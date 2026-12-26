-- Install the read-only KnowledgeSearch endpoint in the schema owning the demo library.
-- Run once after kb-oracle-setup.sql. No table is REST-enabled and the handler accepts no SQL.
declare
  roles_list owa.vc_arr;
  patterns_list owa.vc_arr;
  modules_list owa.vc_arr;
  existing number;
begin
  select count(*) into existing from user_ords_modules
    where name='kb.search.v1' or trim(both '/' from uri_prefix)='kb-search/v1';
  if existing>0 then raise_application_error(-20001,'KnowledgeSearch module already exists'); end if;

  ords.create_role(p_role_name=>'kb.search.reader');
  ords.define_module(p_module_name=>'kb.search.v1', p_base_path=>'kb-search/v1/', p_status=>'NOT_PUBLISHED');
  roles_list(1):='kb.search.reader';
  modules_list(1):='kb.search.v1';
  ords.define_privilege(p_privilege_name=>'kb.search.read',p_roles=>roles_list,
    p_patterns=>patterns_list,p_modules=>modules_list,p_label=>'Read published demo articles');
  ords.define_template(p_module_name=>'kb.search.v1',p_pattern=>'query');
  ords.define_handler(p_module_name=>'kb.search.v1',p_pattern=>'query',p_method=>'POST',
    p_source_type=>ords.source_type_plsql,p_mimes_allowed=>'application/json',p_source=>q'~
declare
  payload clob := :body_text;
  operation varchar2(24) := json_value(payload,'$.operation');
  question varchar2(2000) := trim(json_value(payload,'$.query'));
  wanted_id varchar2(80) := json_value(payload,'$.id');
  tenant constant varchar2(80) := 'demo';
  terms varchar2(3000);
  word varchar2(2000);
  embedding vector(384,float32);
  reply clob;
  part varchar2(32767);
  pos integer := 1;
  min_similarity constant number := 0.32;
  keyword_bonus constant number := 0.15;
begin
  if operation='values' then
    select json_object(
      'categories' value (select json_arrayagg(category order by category returning clob)
        from kb_categories where tenant_id=tenant) format json,
      'tags' value (select json_arrayagg(tag order by tag returning clob)
        from kb_tags where tenant_id=tenant) format json returning clob)
    into reply from dual;
  elsif operation='article' then
    select json_object('id' value article_id,'content' value content returning clob)
    into reply from kb_articles where tenant_id=tenant and article_id=wanted_id and status='published';
  elsif operation='suggest' then
    select coalesce(json_arrayagg(title order by priority,title returning clob),to_clob('[]'))
    into reply from (
      select distinct title, case when instr(lower(title),lower(question))=1 then 0 else 1 end priority
      from kb_articles where tenant_id=tenant and status='published'
        and (instr(lower(title),lower(question))>0 or instr(lower(content),lower(question))>0)
      order by priority,title fetch first 5 rows only
    );
  elsif operation='search' then
    -- Only literal words enter the Oracle Text grammar. Query vectors retain the original sentence.
    if question is not null then
      select vector_embedding(all_minilm_l12_v2 using question as data) into embedding from dual;
      for i in 1..32 loop
        word := regexp_substr(question,'[[:alnum:]]+',1,i);
        exit when word is null;
        if lengthb(word) between 2 and 60 then
          if terms is not null then terms := terms || ' OR '; end if;
          terms := terms || '{' || word || '}';
        end if;
      end loop;
    end if;
    with keyword_hits as (
      select vector_id,score(1) keyword_score from kb_passages
      where tenant_id=tenant and terms is not null and contains(search_text,nvl(terms,'{kbnomatch}'),1)>0
    ), scored as (
      select p.tenant_id,p.article_id,p.version_no,p.title,p.category,p.view_count,
        p.passage_text,p.passage_no,p.created_date,p.last_updated,k.keyword_score,
        case when question is null then p.relevance_score/100
             else 1-vector_distance(p.dense_vector,embedding,cosine)
               + keyword_bonus*nvl(k.keyword_score,0)/100 end match_score
      from kb_search_passages p left join keyword_hits k on k.vector_id=p.vector_id
      where p.tenant_id=tenant
        and (json_value(payload,'$.options.category') is null or p.category=json_value(payload,'$.options.category'))
        and p.last_updated>=nvl(to_date(json_value(payload,'$.options.from'),'YYYY-MM-DD'),p.last_updated)
        and p.last_updated<nvl(to_date(json_value(payload,'$.options.to'),'YYYY-MM-DD'),p.last_updated)+1
        and not exists (
          select 1 from json_table(payload,'$.options.tags[*]' columns(tag varchar2(64 char) path '$')) wanted
          where not exists (select 1 from kb_article_tags t where t.tenant_id=p.tenant_id
            and t.article_id=p.article_id and t.version_no=p.version_no and lower(t.tag)=lower(trim(wanted.tag)))
        )
    ), ranked as (
      select s.*,row_number() over(partition by article_id order by match_score desc,passage_no) hit_no
      from scored s where question is null or keyword_score>0 or match_score>=min_similarity
    )
    select coalesce(json_arrayagg(json_object(
      'id' value r.article_id,'version' value r.version_no,'title' value r.title,
      'category' value r.category,
      'tags' value coalesce((select json_arrayagg(t.tag order by t.tag returning clob)
        from kb_article_tags t where t.tenant_id=r.tenant_id and t.article_id=r.article_id
        and t.version_no=r.version_no),to_clob('[]')) format json,
      'createdDate' value to_char(r.created_date,'YYYY-MM-DD'),
      'lastUpdated' value to_char(r.last_updated,'YYYY-MM-DD'),'viewCount' value r.view_count,
      'preview' value substr(r.passage_text,1,360),
      'relevanceScore' value round(100*greatest(0,least(1,r.match_score))) returning clob)
      order by r.match_score desc,r.article_id returning clob),to_clob('[]'))
    into reply from ranked r where hit_no=1;
  else
    :status_code := 400;
    return;
  end if;
  owa_util.mime_header('application/json',true,'UTF-8');
  while pos <= dbms_lob.getlength(reply) loop
    part := dbms_lob.substr(reply,7000,pos);
    htp.prn(part);
    pos := pos + length2(part);
  end loop;
exception when no_data_found then
  :status_code := 404;
end;
~');
  ords.publish_module(p_module_name=>'kb.search.v1',p_status=>'PUBLISHED');
  commit;
exception when others then
  rollback;
  raise;
end;
/

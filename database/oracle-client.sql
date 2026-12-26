-- Run once as the module owner. Copy the two output lines directly into private server settings.
-- Never commit the output. Oracle only returns the generated secret at creation.
set serveroutput on
declare
  app_name constant varchar2(80) := 'KnowledgeSearch Vercel Reader';
  client_info ords_types.t_client_credentials;
begin
  ords_security.register_client(
    p_name=>app_name, p_grant_type=>'client_credentials',
    p_description=>'Read published demo articles via the KnowledgeSearch module',
    p_support_email=>'support@example.com');
  ords_security.grant_client_role(p_client_name=>app_name, p_role_name=>'kb.search.reader');
  commit;
  client_info.client_key.name := app_name;
  client_info := ords_security.rotate_client_secret(p_client_key=>client_info.client_key);
  dbms_output.put_line('ORACLE_CLIENT_ID='||client_info.client_key.client_id);
  dbms_output.put_line('ORACLE_CLIENT_SECRET='||client_info.client_secret.secret);
exception when others then
  rollback;
  raise;
end;
/

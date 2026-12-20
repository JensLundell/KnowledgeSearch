# Verifies that search history keeps distinct searches and restores their options.
Feature: Recent searches
  As a support agent, I want to repeat a search without re-entering its filters.

  Scenario: Repeat the same query with and without search options
    Given today is "2026-11-15"
    And I open Knowledge Search
    And I have no recent searches
    When I search for "return"
    And I choose the "Returns" category
    And I add the tag "Shipping"
    And I select "18 November 2026" then "21 November 2026" as the update dates
    And I sort by "Most viewed"
    And I search for "return"
    Then I should have 2 recent searches
    When I reload the page
    Then the recent search for "return" in "Returns" should show the tag "Shipping" and sort order "Most viewed"
    When I repeat the recent search for "return" in "Returns"
    Then the search text should be "return"
    And the selected category should be "Returns"
    And the selected tag should be "Shipping"
    And the date range should be "November 18, 2026" to "November 21, 2026"
    And the sort order should be "Most viewed"
    And the matching articles should be
      | Start a return |
    When I repeat the unfiltered search for "return"
    Then the search options should be back to their defaults
    And I should have 2 recent searches
    And the most recent search should be "return" without filters

  Scenario: Keep the last five distinct searches and move a repeated search to the top
    Given I open Knowledge Search
    And I have no recent searches
    When I submit these searches in order
      | shipping |
      | billing  |
      | refund   |
      | tax      |
      | alerts   |
      | delivery |
      | Billing  |
    And I reload the page
    Then my recent searches should be listed newest first
      | Billing  |
      | delivery |
      | alerts   |
      | tax      |
      | refund   |
    When I repeat the unfiltered search for "refund"
    Then the five refund articles should be listed in relevance order
    And the most recent search should be "refund" without filters

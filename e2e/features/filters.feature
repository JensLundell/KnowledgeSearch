# Covers filter combinations, date boundaries, sorting and collapsible search options.
Feature: Refine article search results

  Scenario: Keep the selected category while search options are collapsed
    Given I open Knowledge Search
    When I choose the "Returns" category
    Then I should see 6 matching articles
    And I should be able to reset the options
    When I collapse the search options
    Then the category and reset controls should be hidden
    And I should see 6 matching articles
    When I reopen the search options with the keyboard
    Then the selected category should be "Returns"
    When I reset the search options
    Then no category should be selected
    And I should see the search prompt without results

  Scenario: Require all selected tags within the chosen category
    Given I open Knowledge Search
    When I select the suggested tag "Refunds" after typing "Refu"
    Then I should see 4 matching articles
    When I choose the "Returns" category
    Then I should see 3 matching articles
    When I add the tag "returns"
    Then the matching articles should be
      | Return policy |
    When I reset the search options
    Then I should see the search prompt without results

  Scenario: Include both dates when the end date is selected first
    Given today is "2026-11-15"
    And I open Knowledge Search
    When I select "21 November 2026" then "18 November 2026" as the update dates
    Then the matching articles should be
      | The clinic network overview       |
      | Add or edit payment methods       |
      | Discounted prices                 |
      | Manage a Pet Coverage plan        |
      | Notification preferences          |
      | Start a return                    |
      | Transition your dog to Fresh Meals |
    When I clear the date range
    Then I should see the search prompt without results

  Scenario: Sort the same category by popularity, date and relevance
    Given I open Knowledge Search
    When I choose the "Returns" category
    Then I should see 6 matching articles
    When I sort by "Most viewed"
    Then the first article should be "Start a return"
    When I sort by "Newest first"
    Then the first article should be "Return policy"
    When I sort by "Relevance"
    Then the first article should be "Get help with a late delivery"
    When I search for "refund"
    And I clear the search bar
    Then I should see 6 matching articles
    And the selected category should be "Returns"

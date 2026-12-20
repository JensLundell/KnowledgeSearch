# Covers article previews, pane sizing, keyboard focus and mobile layout.
Feature: Read an article alongside search results

  Scenario: Resize the reading pane and switch articles without losing keyboard focus
    Given I open Knowledge Search
    When I search for "refund"
    Then I should see 5 matching articles
    And the previews should include "Monitor return progress" but omit "Select View return details"
    When I open the article "Return status"
    Then the article heading "Return status" should have focus
    And the article should include "Select View return details"
    When I move the divider left with the keyboard
    Then the article pane should be wider
    When I open the article "Return policy"
    Then the article heading "Return policy" should have focus
    And "Return policy" should be the current result
    When I close the article
    Then the article pane should be hidden
    And the result "Return policy" should have focus

  Scenario: Return focus to the results heading when the original result disappears
    Given I open Knowledge Search
    When I search for "refund"
    And I open the article "Return status"
    Then the article should be visible
    When I search for "warranty"
    Then the matching articles should be
      | Find product details and support |
    When I close the article
    Then the search results heading should have focus

  Scenario: Read an article below the results on a phone
    Given I am using a phone with a 390 by 844 pixel screen
    And I open Knowledge Search
    When I search for "warranty"
    Then the matching articles should be
      | Find product details and support |
    When I open the article "Find product details and support"
    Then the article should be in view below the results
    And the divider should be hidden
    And the page should fit without horizontal scrolling

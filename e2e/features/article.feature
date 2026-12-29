# Covers article previews, pane sizing, keyboard focus and mobile layout.
Feature: Read an article alongside search results

  Scenario: Resize the reading pane and switch articles without losing keyboard focus
    Given I open Knowledge Search
    When I search for "refund"
    Then the previews should include "Monitor return progress" but omit "Select View return details"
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
    When I search for "warranty specifications"
    Then the matching articles should be
      | Find product details and support |
    When I close the article
    Then the search results heading should have focus

  Scenario: Read an article below the results on a phone
    Given I am using a phone with a 390 by 844 pixel screen
    And I open Knowledge Search
    When I search for "warranty specifications"
    Then the matching articles should be
      | Find product details and support |
    When I open the article "Find product details and support"
    Then the article should be in view below the results
    And the divider should be hidden
    And the page should fit without horizontal scrolling

  Scenario: Find a word from the original article that is missing from the local breed guide
    Given I open Knowledge Search
    When I choose the "Dog breeds" category
    And I search for "Beagle horseback"
    Then "Beagle breed guide" should be marked as a full article match
    When I open the article "Beagle breed guide"
    Then the article should include "Life expectancy"
    And the article should have no external links

  Scenario: Filter by collection and find a word from the end of a breed profile
    Given I open Knowledge Search
    When I select the suggested tag "Pet care library" after typing "Pet care"
    And I search for "Beagle begueule"
    Then the matching articles should be
      | Beagle breed profile |
    And "Beagle breed profile" should be marked as a full article match
    When I open the article "Beagle breed profile"
    Then the article should include "Limber Tail Syndrome"
    And the article should have no external links

  Scenario: Read a product FAQ and locate the buying guide
    Given I open Knowledge Search
    When I choose the "Product FAQs" category
    And I search for "clean orthopedic dog beds"
    And I open the article "What is the best way to clean orthopedic dog beds?"
    Then the article should include "foam core"
    And the article should have no external links
    When I close the article
    And I choose the "Buying guides" category
    And I search for "orthopedic dog beds"
    And I open the article "Best Orthopedic Dog Beds"
    Then the article should include "ease of cleaning"
    And the article should have no external links

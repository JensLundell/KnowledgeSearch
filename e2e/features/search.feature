# Covers ranking, keyboard suggestions and recovery from empty results.
Feature: Search for knowledge articles

  Background:
    Given I open Knowledge Search

  Scenario: Browse the full library in its default order
    Then the page heading should be "Knowledge Article Search"
    And the result count should match the library size
    And I should see the full library
    And the last article should be "Senior and military discounts"

  Scenario: Ignore extra spaces and letter case, then narrow results with another word
    When I search for "  ReFuNd  "
    Then the five refund articles should be listed in relevance order
    When I search for "refund paypal"
    Then the matching articles should be
      | Return status |

  Scenario: Select a suggestion using the keyboard
    When I type "warranty" in the search bar
    Then I should see the suggestion "Find product details and support"
    When I select the first suggestion with the keyboard
    Then the search text should be "Find product details and support"
    And the matching articles should be
      | Find product details and support |

  Scenario: Clear an unsuccessful search to browse the library again
    When I search for "unmatched-keyword"
    Then I should see the message "No articles found"
    And I should see 0 matching articles
    When I clear the search bar
    Then the search bar should be empty
    When I press Enter in the search bar
    Then I should see the full library

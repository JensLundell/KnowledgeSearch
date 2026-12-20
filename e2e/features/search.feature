# Covers the initial prompt, ranking, keyboard suggestions and recovery from empty results.
Feature: Search for knowledge articles

  Background:
    Given I open Knowledge Search

  Scenario: Wait for criteria before displaying results
    Then the page heading should be "Knowledge Article Search"
    And I should see the search prompt without results
    When I sort by "Most viewed"
    And I press Enter in the search bar
    Then I should see the search prompt without results

  Scenario: Ignore extra spaces and letter case, then narrow results with another word
    When I search for "  ReFuNd  "
    Then the five refund articles should be listed in relevance order
    And the result count should read "5 articles for “ReFuNd”"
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

  Scenario: Clear an unsuccessful search to return to the prompt
    When I search for "unmatched-keyword"
    Then I should see the message "No articles found"
    And I should see 0 matching articles
    When I clear the search bar
    Then the search bar should be empty
    And I should see the search prompt without results

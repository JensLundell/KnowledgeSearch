# Verifies configurable page sections and recovery from an initial search failure.
Feature: Load the Knowledge Search page

  Scenario: Display only the configured sections and filters
    Given the page is configured with the heading "Support Library" and only a category filter
    When I open Knowledge Search
    Then the page heading should be "Support Library"
    And the category filter should be visible
    And I should see the search prompt without results
    And the header, search bar and recent searches should be absent
    And the tags, date and sort controls should be absent
    When I choose the "Returns" category
    Then I should see 6 matching articles

  Scenario: Switch to local articles when the demo API is unavailable
    Given I open the site with an unavailable demo API
    When I open API settings
    Then only "Vercel demo API" should be checked among the four modes
    When I select "Local articles" in API settings
    Then the URL should use local mode and keep the other parameters
    When I open API settings
    Then only "Local articles" should be checked among the four modes

  Scenario: Retry an unavailable search without reloading the page
    Given Knowledge Search is set to fail on the first request
    When I search for "refund"
    Then I should see the error "Search unavailable"
    When I retry the search
    Then the five refund articles should be listed in relevance order
    And the search error should disappear

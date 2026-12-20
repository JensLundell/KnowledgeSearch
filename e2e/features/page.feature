# Verifies configurable page sections and recovery from an initial search failure.
Feature: Load the Knowledge Search page

  Scenario: Display only the configured sections and filters
    Given the page is configured with the heading "Support Library" and only a category filter
    When I open Knowledge Search
    Then the page heading should be "Support Library"
    And the category filter should be visible
    And I should see the full library
    And the header, search bar and recent searches should be absent
    And the tags, date and sort controls should be absent

  Scenario: Retry an unavailable search without reloading the page
    Given the first search fails when I open Knowledge Search
    Then I should see the error "Search unavailable"
    When I retry the search
    Then I should see the full library
    And the search error should disappear

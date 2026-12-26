Feature: Archive finished Actions
  Scenario: AC3 Preserve board organization
    Given a cancelled Action placed between two cards in each of two Views
    When I archive that Action
    Then it is absent from Default Kanban and both Views
    And each View keeps its remaining cards in their previous relative order

  Scenario Outline: AC4 Reject an invalid archive
    Given an Action in state <state>
    When I attempt to archive it
    Then I receive an explanation of the invalid transition
    And the Action, View organization and event history are unchanged

    Examples:
      | state       |
      | open        |
      | in_progress |
      | waiting     |
      | archived    |

  Scenario: AC5 Leave no partial archive
    Given a completed Action with a saved position in a View
    When recording the archive event fails during archival
    Then the Action remains completed in its original position
    And the event history is unchanged

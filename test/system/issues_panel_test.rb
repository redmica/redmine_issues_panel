require File.expand_path('../../test_helper', __FILE__)
require File.expand_path('../../../../../test/application_system_test_case', __FILE__)

class IssuesPanelSystemTest < ApplicationSystemTestCase
  def setup
    super
    Project.find(1).enabled_modules << EnabledModule.new(name: 'issues_panel')
    log_user('jsmith', 'jsmith')
    visit '/projects/ecookbook/issues_panel?query_id=100'
  end

  test 'dragging a card to another status column changes the status of the issue' do
    assert_selector 'td.issue-card-receiver[data-status-id="1"] #issue-card-1'

    drag_card '#issue-card-1', 'td.issue-card-receiver[data-status-id="2"]'

    assert_selector 'td.issue-card-receiver[data-status-id="2"] #issue-card-1'
    assert_no_selector 'td.issue-card-receiver[data-status-id="1"] #issue-card-1'
    assert_equal 2, Issue.find(1).status_id
  end

  test 'dropping a card outside the status columns moves it back' do
    drag_card '#issue-card-1', '#content h2'

    assert_selector 'td.issue-card-receiver[data-status-id="1"] #issue-card-1[style*="left: 0px"][style*="top: 0px"]'
    assert_equal 1, Issue.find(1).status_id
  end

  test 'a card can be dragged again after it has been moved' do
    drag_card '#issue-card-1', 'td.issue-card-receiver[data-status-id="2"]'
    assert_selector 'td.issue-card-receiver[data-status-id="2"] #issue-card-1'

    drag_card '#issue-card-1', 'td.issue-card-receiver[data-status-id="5"]'

    assert_selector 'td.issue-card-receiver[data-status-id="5"] #issue-card-1'
    assert_equal 5, Issue.find(1).status_id
  end

  private

  def drag_card(card, target)
    page.driver.browser.action
      .click_and_hold(find(card).native)
      .move_to(find(target).native)
      .release
      .perform
  end
end

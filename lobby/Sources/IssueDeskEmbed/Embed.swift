import SwiftUI

/// IssueDesk's main screen, with a store that outlives the view.
@MainActor
public final class IssueDeskEmbed {
    private let store = IssueStore.live()
    public init() {}
    public var view: some View { ContentView().environment(store) }
    public func refresh() {
        store.loadChecklists()
        Task { await store.refreshList() }
    }
}

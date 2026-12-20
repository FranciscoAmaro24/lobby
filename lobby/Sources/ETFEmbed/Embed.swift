import SwiftUI

/// The ETF app's main screen, with a model that outlives the view. Mirrors its App.swift.
@MainActor
public final class ETFEmbed {
    private let model = AppModel()
    public init() {}
    public var view: some View {
        ContentView().environmentObject(model).frame(minWidth: 1100, minHeight: 680)
            .task { [model] in if !model.isWorking, model.output == nil { model.run(forceRefresh: false, validate: false) } }
    }
    public func refresh() { model.run(forceRefresh: true, validate: false) }
}

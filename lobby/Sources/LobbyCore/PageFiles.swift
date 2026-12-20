import Foundation
import UniformTypeIdentifiers

/// Maps a page's URL path to a file, refusing anything outside its folder.
public enum PageFiles {
    public static func resolve(_ urlPath: String, root: URL, index: String) -> URL? {
        let relative = String(urlPath.drop { $0 == "/" })
        let base = root.resolvingSymlinksInPath().standardizedFileURL
        let file = base.appending(path: relative.isEmpty ? index : relative).resolvingSymlinksInPath().standardizedFileURL
        guard file.path.hasPrefix(base.path + "/"),
              !file.path.dropFirst(base.path.count).split(separator: "/").contains(where: { $0.hasPrefix(".") }) else { return nil }
        var isFolder: ObjCBool = false
        guard FileManager.default.fileExists(atPath: file.path, isDirectory: &isFolder), !isFolder.boolValue else { return nil }
        return file
    }

    public static func contentType(_ file: URL) -> String {
        let type = UTType(filenameExtension: file.pathExtension)
        let mime = type?.preferredMIMEType ?? "application/octet-stream"
        return type?.conforms(to: .text) == true || mime.hasSuffix("javascript") || mime.hasSuffix("json") ? "\(mime); charset=utf-8" : mime
    }
}

import AppKit

final class DesktopLauncher: NSObject, NSApplicationDelegate {
    private let game = Process()
    private let release = URL(fileURLWithPath: Bundle.main.object(forInfoDictionaryKey: "StudioReleaseDirectory") as? String
                              ?? NSHomeDirectory() + "/Studio-Roster", isDirectory: true)
    private let logURL = FileManager.default.homeDirectoryForCurrentUser
        .appendingPathComponent("Library/Logs/The Movies/launcher.log")

    private func showRunningGame() -> Bool {
        let player = release.appendingPathComponent("unity/Builds/macOS/Project Studio Visual Spike.app").standardizedFileURL
        guard let app = NSWorkspace.shared.runningApplications.first(where: {
            $0.bundleURL?.standardizedFileURL == player
        }) else { return false }
        if #available(macOS 14, *) { NSApp.yieldActivation(to: app) }
        app.unhide()
        app.activate(options: [.activateAllWindows])
        return true
    }

    @objc private func playerLaunched(_ notification: Notification) {
        if showRunningGame() {
            NSWorkspace.shared.notificationCenter.removeObserver(self, name: NSWorkspace.didLaunchApplicationNotification, object: nil)
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        _ = showRunningGame()
        return false
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        if showRunningGame() {
            NSApp.terminate(nil)
            return
        }

        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(playerLaunched(_:)),
                                                         name: NSWorkspace.didLaunchApplicationNotification, object: nil)
        let command = release.appendingPathComponent("Play Studio Release.command")
        do {
            let files = FileManager.default
            try files.createDirectory(at: logURL.deletingLastPathComponent(), withIntermediateDirectories: true,
                                      attributes: [.posixPermissions: 0o700])
            try Data().write(to: logURL, options: .atomic)
            let log = try FileHandle(forWritingTo: logURL)
            defer { try? log.close() }

            game.executableURL = command
            game.currentDirectoryURL = release
            game.arguments = Array(CommandLine.arguments.dropFirst().filter { !$0.hasPrefix("-psn_") })
            game.standardOutput = log
            game.standardError = log
            game.terminationHandler = { process in
                DispatchQueue.main.async {
                    if process.terminationStatus != 0 {
                        self.showError("The game stopped during this session. See \(self.logURL.path) for details.")
                    }
                    NSApp.terminate(nil)
                }
            }
            try game.run()
        } catch {
            showError("Couldn’t open the studio release at \(command.path).\n\n\(error.localizedDescription)")
            NSApp.terminate(nil)
        }
    }

    private func showError(_ message: String) {
        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = "The Movies"
        alert.informativeText = message
        alert.runModal()
    }
}

let delegate = DesktopLauncher()
let application = NSApplication.shared
application.delegate = delegate
application.run()

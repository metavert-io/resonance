import SwiftUI
import WebKit
import AVFoundation
import MediaPlayer

@main
struct ResonanceApp: App {
    @StateObject private var stage = StageSession()
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            StageSurface(session: stage)
                .ignoresSafeArea()
                .background(.black)
                .statusBarHidden()
                .preferredColorScheme(.dark)
                .sheet(isPresented: $stage.browsing) {
                    MusicBrowser(session: stage)
                        .tint(Color(red: 0.855, green: 1, blue: 0.385))
                }
                .sheet(isPresented: $stage.showingHelp) {
                    StageHelp().tint(Color(red: 0.855, green: 1, blue: 0.385))
                }
                .onChange(of: phase) { _, state in
                    if state == .background { stage.suspend() }
                    if state == .active { stage.resume() }
                }
        }
    }
}

// External links are fixed here. The stage never supplies or opens arbitrary URLs.
enum ResonanceLinks {
    static let support = URL(string: "https://metavert.io/contact")!
    static let email = URL(string: "mailto:support@metavert.io")!
    static let privacy = URL(string: "https://metavert.io/privacy-policy")!
    static let terms = URL(string: "https://metavert.io/terms-of-service")!
}

struct StageHelp: View {
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            List {
                Section("Your music on stage") {
                    Text("Tap Play for an instant show. To hear your own collection, tap Music and choose a song or playlist. Downloaded, unprotected iTunes Store purchases can drive the DJ, lights and cameras. You can also open unprotected songs in Files.")
                    Text("Look for a waveform to confirm beat sync. Protected Apple Music subscription tracks and cloud-only songs can play in Ambient mode without choreography.")
                    Text("Shows can include flashing lights. Turn on Reduced motion & flashes in Show settings for gentler effects. Some light changes remain.")
                }
                Section("Support") {
                    Link(destination: ResonanceLinks.support) { Label("Contact Metavert", systemImage: "bubble.left") }
                    Link(destination: ResonanceLinks.email) { Label("support@metavert.io", systemImage: "envelope") }
                }
                Section("Privacy & terms") {
                    Text("Resonance analyzes music and lyric tags on this device. It has no ads or tracking. Metavert doesn’t receive your songs, playlists or listening history. You can change Music access in Settings.")
                    Link(destination: ResonanceLinks.privacy) { Label("Privacy Policy", systemImage: "hand.raised") }
                    Link(destination: ResonanceLinks.terms) { Label("Metavert Terms of Service", systemImage: "doc.text") }
                }
                Section {
                    Text("Resonance by Metavert LLC").font(.headline)
                    Text("Built with Daedala, Three.js and Phosphor Icons.").font(.footnote).foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Help & privacy")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
        .preferredColorScheme(.dark)
    }
}

struct StageSurface: UIViewRepresentable {
    @ObservedObject var session: StageSession
    func makeUIView(context: Context) -> WKWebView {
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(session, name: "resonance")
        let stage = WKWebView(frame: .zero, configuration: config)
        stage.scrollView.contentInsetAdjustmentBehavior = .never
        stage.scrollView.bounces = false
        stage.scrollView.isScrollEnabled = false
        stage.isOpaque = false
        stage.backgroundColor = .black
        stage.navigationDelegate = session
        session.web = stage
        session.loadStage()
        return stage
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
    static func dismantleUIView(_ web: WKWebView, coordinator: ()) {
        web.configuration.userContentController.removeScriptMessageHandler(forName: "resonance")
    }
}

@MainActor
final class StageSession: NSObject, ObservableObject, WKScriptMessageHandler, WKNavigationDelegate {
    @Published var browsing = false
    @Published var showingHelp = false
    weak var web: WKWebView?
    private let page = Bundle.main.url(forResource: "index", withExtension: "html")!
    private var trackAt: ((Int) -> StageTrack)?
    private var count = 0
    private var track: StageTrack?
    private var local: AVPlayer?
    private var endObserver: NSObjectProtocol?
    private var usingMusic = false
    private var seekID = 0
    private var seeking = false
    #if DEBUG
    var muteFixtures = false
    var fixturePosition: Double? { local?.currentTime().seconds }
    #endif
    private var index = 0
    private var generation = 0
    private var preparation: Task<Void, Never>?
    private var poller: Timer?
    private var lastTime = 0.0
    private var heard = false
    private var preparing = false
    private var repeatSong = false
    private var requestedInitialLayout = false
    private var suspended = false
    private var wantsPlayback = false
    private var player: MPMusicPlayerController { .applicationMusicPlayer }

    func loadStage() {
        web?.loadFileURL(page, allowingReadAccessTo: page)
    }
    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.standardizedFileURL == page.standardizedFileURL ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        stop()
        loadStage()
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.webView === web, web?.url?.standardizedFileURL == page.standardizedFileURL,
              let body = message.body as? [String: Any], let action = body["action"] as? String else { return }
        switch action {
        case "help": showingHelp = true
        case "library": browsing = true
        case "rotate":
            guard let scene = web?.window?.windowScene else { return }
            let preferPortrait = body["portrait"] as? Bool ?? false
            scene.requestGeometryUpdate(.iOS(interfaceOrientations: preferPortrait ? .portrait : .landscape)) { [weak self] _ in
                self?.web?.evaluateJavaScript("window.resonanceRotationDenied?.()")
            }
        case "awake": UIApplication.shared.isIdleTimerDisabled = !suspended && (body["on"] as? Bool ?? false)
        case "repeat": repeatSong = body["on"] as? Bool ?? false
        default:
            guard let track, count > 0, body["id"] as? Int == generation else { return }
            switch action {
            case "play": start()
            case "pause": pause()
            case "seek":
                if let t = body["seconds"] as? Double, t.isFinite {
                    seek(max(0, min(track.duration, t)))
                }
            case "skip":
                guard let delta = body["by"] as? Int, [-1,1].contains(delta) else { return }
                select((index + delta + count) % count)
            case "stop": stop()
            default: break
            }
        }
    }
    // One launch preference. Subsequent rotations follow the device, including
    // after a trip to Music, the file picker, or the lock screen.
    private func preferLandscapeOnce() {
        guard !requestedInitialLayout, let scene = web?.window?.windowScene,
              scene.activationState == .foregroundActive else { return }
        requestedInitialLayout = true
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: .landscape)) { _ in
            // Portrait and windowed iPad layouts also support the whole show.
        }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        preferLandscapeOnce()
    }
    func resume() {
        preferLandscapeOnce()
        suspended = false
        web?.evaluateJavaScript("window.resonanceResume?.()")
    }
    func suspend() {
        suspended = true
        wantsPlayback = false
        UIApplication.shared.isIdleTimerDisabled = false
        pause()
        web?.evaluateJavaScript("window.resonanceSuspend?.()")
    }
    private func pause() {
        wantsPlayback = false
        local?.pause()
        if usingMusic { player.pause() }
        report()
    }
    private func resetPlayback() {
        generation += 1
        preparation?.cancel()
        poller?.invalidate()
        poller = nil
        if let observer = endObserver { NotificationCenter.default.removeObserver(observer) }
        endObserver = nil
        local?.pause()
        local = nil
        if usingMusic { player.stop() }
        usingMusic = false
        preparing = false
        wantsPlayback = false
        heard = false
        seeking = false
        lastTime = 0
        track = nil
        UIApplication.shared.isIdleTimerDisabled = false
    }
    private func stop() {
        resetPlayback()
        count = 0
        trackAt = nil
    }
    func play(_ items: [MPMediaItem], at position: Int) {
        begin(count: items.count, at: position) { StageTrack(items[$0]) }
    }
    func begin(count: Int, at position: Int, resolve: @escaping (Int) -> StageTrack) {
        guard (0..<count).contains(position) else { return }
        browsing = false
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        trackAt = resolve
        self.count = count
        select(position, fromBrowser: true)
    }
    private func deliver(_ event: [String: Any]) async throws {
        guard let web else { throw CancellationError() }
        _ = try await web.callAsyncJavaScript("await window.resonanceEvent(event); return true",
            arguments: ["event":event], in: nil, contentWorld: .page)
    }
    private func send(_ event: [String: Any]) {
        web?.callAsyncJavaScript("window.resonanceEvent(event)", arguments: ["event":event],
                                 in: nil, in: .page, completionHandler: nil)
    }
    private func select(_ position: Int, fromBrowser: Bool = false) {
        guard let next = trackAt?(position) else { return }
        resetPlayback()
        let id = generation
        index = position
        track = next
        let duration = next.duration
        preparation = Task { [weak self] in
            guard let self, self.generation == id else { return }
            do {
                try await self.deliver(["type":"loading","id":id,"index":position,
                    "count":self.count,"title":next.title,
                    "warned":fromBrowser && next.asset == nil,
                    "duration":duration.isFinite ? duration : 0,
                    "seed":String(next.item?.persistentID ?? 0)])
                guard duration.isFinite, duration > 0, duration <= 3 * 3600 else { throw MediaFailure.duration }
                var reason = next.access.reason
                var guidance = next.access.guidance
                if let url = next.asset {
                    let data: Data?
                    do {
                        data = try await LocalAudio.mono(url)
                    } catch MediaFailure.protected {
                        data = nil
                        reason = MusicAccess.protectedAudio.reason
                        guidance = MusicAccess.protectedAudio.guidance
                    } catch {
                        data = nil
                        reason = "Audio decode failed"
                    }
                    try Task.checkCancellation()
                    if let data {
                        let size = 384 * 1024
                        for start in stride(from: 0, to: data.count, by: size) {
                            try Task.checkCancellation()
                            let chunk = data[start..<min(data.count, start+size)]
                            try await self.deliver(["type":"samples","id":id,"data":chunk.base64EncodedString()])
                        }
                        try Task.checkCancellation()
                        // Play the exact recording that supplied this analysis. The
                        // next item never inherits the preceding player's clock.
                        let audio = AVPlayer(url: url)
                        #if DEBUG
                        if next.item == nil { audio.isMuted = self.muteFixtures }
                        #endif
                        self.local = audio
                        self.endObserver = NotificationCenter.default.addObserver(
                            forName: AVPlayerItem.didPlayToEndTimeNotification,
                            object: audio.currentItem, queue: .main) { [weak self] _ in
                            Task { @MainActor in
                                guard let self, self.generation == id, self.local != nil else { return }
                                self.finished()
                            }
                        }
                    }
                }
                try Task.checkCancellation()
                let mapped = self.local != nil
                let lyrics = mapped ? next.item?.lyrics ?? "" : ""
                try await self.deliver(["type":"ready","id":id,"mapped":mapped,"reason":reason,"guidance":guidance,
                                        "lyrics":lyrics.utf8.count <= 524288 ? lyrics : ""])
            } catch {
                if self.generation == id { self.fail("Could not prepare this track. Choose another song.") }
            }
        }
    }
    private func fail(_ message: String) {
        send(["type":"error","id":generation,"text":message])
        stop()
    }
    private func watchClock() {
        guard poller == nil else { return }
        let id = generation
        poller = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.generation == id else { return }
                self.report()
            }
        }
    }
    private func start() {
        guard !suspended, let track else { return }
        wantsPlayback = true
        if preparing { return }
        if let local {
            if lastTime >= track.duration - 0.1 { seek(0) }
            try? AVAudioSession.sharedInstance().setActive(true)
            local.play()
            watchClock()
            return
        }
        guard let item = track.item else { fail("No playable audio"); return }
        if poller != nil {
            if lastTime >= track.duration - 0.1 { seek(0) }
            player.play()
            return
        }
        let id = generation
        preparing = true
        usingMusic = true
        player.setQueue(with: MPMediaItemCollection(items: [item]))
        player.repeatMode = .none
        player.shuffleMode = .off
        player.prepareToPlay { [weak self] error in
            Task { @MainActor in
                guard let self, self.generation == id else { return }
                self.preparing = false
                if error != nil {
                    self.fail("Music could not play this song. Check that it is available on this device.")
                    return
                }
                guard self.wantsPlayback, !self.suspended else { return }
                self.player.currentPlaybackTime = 0
                self.player.play()
                self.watchClock()
            }
        }
    }
    private func seek(_ time: Double) {
        lastTime = time
        if let local {
            seekID += 1
            let request = seekID, id = generation
            seeking = true
            local.seek(to: CMTime(seconds: time, preferredTimescale: 600), toleranceBefore: .zero,
                       toleranceAfter: .zero) { [weak self] _ in
                Task { @MainActor in
                    guard let self, self.generation == id, self.seekID == request else { return }
                    self.seeking = false
                    self.report()
                }
            }
        } else if usingMusic {
            player.currentPlaybackTime = time
            report()
        }
    }
    private func finished() {
        guard let track else { return }
        heard = false
        if wantsPlayback && !suspended {
            if repeatSong {
                if usingMusic { select(index) }
                else { seek(0); start() }
                return
            }
            if index+1 < count { select(index+1); return }
        }
        wantsPlayback = false
        poller?.invalidate()
        poller = nil
        lastTime = track.duration
        publishClock(false)
    }
    private func publishClock(_ running: Bool) {
        send(["type":"clock","id":generation,"time":lastTime,"running":running,
              "sentAt":Date().timeIntervalSince1970 * 1000])
    }
    private func report() {
        guard let track, poller != nil, !seeking else { return }
        if let local {
            if local.status == .failed || local.currentItem?.status == .failed {
                fail("The local audio could not be played. Try opening the original in Files.")
                return
            }
            let t = local.currentTime().seconds
            guard t.isFinite, t >= 0 else { return }
            lastTime = t
            publishClock(local.timeControlStatus == .playing)
            return
        }
        guard usingMusic else { return }
        let state = player.playbackState, t = player.currentPlaybackTime
        let duration = track.duration
        if state == .playing { heard = true }
        if heard && wantsPlayback && !suspended && (state == .stopped || (state == .paused && lastTime > duration - 0.55 && (t < 0.25 || t >= duration - 0.05))) {
            finished()
            return
        }
        if t.isFinite && t >= 0 { lastTime = t }
        publishClock(state == .playing)
    }
}

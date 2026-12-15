import SwiftUI
import MediaPlayer

struct MusicWarning: Identifiable {
    let id = UUID()
    let message: String
    let play: () -> Void

    init?(title: String, access: MusicAccess, play: @escaping () -> Void) {
        guard access.asset == nil else { return nil }
        let song = title.isEmpty ? "This song" : "“\(title.prefix(70))”"
        var text = "\(song) will play in Ambient mode. Lights and cameras won’t follow the beat."
        if access == .cloud || access == .protectedAudio {
            text += " Downloading through an Apple Music subscription won’t change that."
        }
        message = text + "\n\n" + access.guidance
        self.play = play
    }

    var alert: Alert {
        Alert(title: Text("Play without choreography?"), message: Text(message),
              primaryButton: .default(Text("Play Anyway"), action: play),
              secondaryButton: .cancel(Text("Choose Another")))
    }
}

struct MusicBrowser: View {
    @ObservedObject var session: StageSession
    @Environment(\.dismiss) private var dismiss
    @State private var status = MPMediaLibrary.authorizationStatus()
    @State private var lists: [MPMediaPlaylist] = []
    @State private var songs: [MPMediaItem] = []
    @State private var tab = 0
    @State private var search = ""
    @State private var loaded = false
    @State private var warning: MusicWarning?

    private func choose(_ items: [MPMediaItem], at index: Int) {
        let track = StageTrack(items[index])
        let play = { [session] in session.play(items, at: index) }
        if let prompt = MusicWarning(title: track.title, access: track.access, play: play) {
            warning = prompt
        } else {
            play()
        }
    }

    var body: some View {
        NavigationStack {
            Group {
                if status == .denied || status == .restricted {
                    ContentUnavailableView {
                        Label("Music access is off", systemImage: "music.note.list")
                    } description: {
                        Text("Allow Music access for Resonance in Settings, or use Files and the built-in tracks.")
                    } actions: {
                        if let url = URL(string: UIApplication.openSettingsURLString) {
                            Link("Open Settings", destination: url)
                        }
                    }
                } else if !loaded {
                    ProgressView("Opening Music…")
                } else {
                    List {
                        Section {
                            Picker("Library", selection: $tab) {
                                Text("Playlists").tag(0)
                                Text("Songs").tag(1)
                            }.pickerStyle(.segmented)
                        }.listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
                        if tab == 0 {
                            let matches = lists.filter { search.isEmpty || ($0.name ?? "").localizedCaseInsensitiveContains(search) }
                            if matches.isEmpty { Text("No matching playlists").foregroundStyle(.secondary) }
                            ForEach(matches, id: \.persistentID) { list in
                                NavigationLink {
                                    PlaylistView(name: list.name ?? "Playlist", items: list.items.filter { $0.mediaType.contains(.music) }, choose: choose)
                                } label: {
                                    HStack(spacing: 14) {
                                        Image(systemName: "music.note.list").foregroundStyle(.tint)
                                        Text(list.name ?? "Playlist").lineLimit(2)
                                    }.padding(.vertical, 7)
                                }
                            }
                        } else {
                            let matches = songs.filter { item in
                                search.isEmpty || (item.title ?? "").localizedCaseInsensitiveContains(search) ||
                                    (item.artist ?? "").localizedCaseInsensitiveContains(search)
                            }
                            SongRows(items: matches, choose: choose)
                        }
                        StageLegend()
                    }
                    .searchable(text: $search, prompt: tab == 0 ? "Find a playlist" : "Song or artist")
                }
            }
            .navigationTitle("Your music")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
            .task {
                if status == .notDetermined {
                    status = await withCheckedContinuation { continuation in
                        MPMediaLibrary.requestAuthorization { continuation.resume(returning: $0) }
                    }
                }
                guard status == .authorized else { return }
                lists = MPMediaQuery.playlists().collections?.compactMap { $0 as? MPMediaPlaylist } ?? []
                songs = MPMediaQuery.songs().items ?? []
                tab = lists.isEmpty ? 1 : 0
                loaded = true
            }
        }
        .alert(item: $warning) { $0.alert }
    }
}

private struct PlaylistView: View {
    let name: String
    let items: [MPMediaItem]
    let choose: ([MPMediaItem], Int) -> Void
    var body: some View {
        List {
            if !items.isEmpty {
                Section {
                    Button { choose(items, 0) } label: {
                        Label("Play all · \(items.count)", systemImage: "play.fill").font(.headline)
                            .frame(maxWidth: .infinity).padding(.vertical, 6)
                    }
                }
            }
            SongRows(items: items, choose: choose)
            StageLegend()
        }.navigationTitle(name)
    }
}

private struct SongRows: View {
    let items: [MPMediaItem]
    let choose: ([MPMediaItem], Int) -> Void
    var body: some View {
        if items.isEmpty { Text("No songs available").foregroundStyle(.secondary) }
        ForEach(items.indices, id: \.self) { i in
            let item = items[i]
            let availability = StageTrack(item)
            let available = availability.asset != nil
            Button { choose(items, i) } label: {
                HStack(spacing: 12) {
                    Text(String(i+1)).font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                        .frame(minWidth: 22)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(item.title ?? "Untitled").foregroundStyle(.primary).lineLimit(2)
                        Text(item.artist ?? "Unknown artist").font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 3) {
                        Image(systemName: available ? "waveform" : "moon.stars")
                        Text(available ? "Analyze" : "Ambient").font(.caption2)
                    }.foregroundStyle(available ? Color.accentColor : Color.secondary)
                        .accessibilityLabel(available ? "Audio analysis" : "Ambient. " + availability.access.reason)
                }.padding(.vertical, 3).contentShape(Rectangle())
            }.buttonStyle(.plain)
        }
    }
}

private struct StageLegend: View {
    var body: some View {
        Section {
            Label("Accessible audio drives the show on this device.", systemImage: "waveform")
            Label("Ambient plays without choreography. For beat sync, download a purchased song to this device or open an unprotected copy in Files. Streaming may use data.", systemImage: "moon.stars")
        }.font(.footnote).foregroundStyle(.secondary)
    }
}

import AVFoundation
import MediaPlayer

// A Music item can lack a readable asset even when the listener owns it.
// Describe access to the recording, never infer a purchase from a cloud flag.
enum MusicAccess: Equatable {
    case readable(URL), protectedAudio, cloud, unavailable, tooLong

    init(duration: Double, protected: Bool, url: @autoclosure () -> URL?, cloud: @autoclosure () -> Bool) {
        if duration > 1200 { self = .tooLong }
        else if protected { self = .protectedAudio }
        else if let local = url(), local.isFileURL || local.scheme == "ipod-library" { self = .readable(local) }
        else { self = cloud() ? .cloud : .unavailable }
    }

    var asset: URL? {
        if case let .readable(url) = self { return url }
        return nil
    }

    var reason: String {
        switch self {
        case .readable: return ""
        case .protectedAudio: return "Protected audio"
        case .cloud: return "No readable download"
        case .unavailable: return "Audio unavailable"
        case .tooLong: return "Over 20 minutes"
        }
    }

    var guidance: String {
        switch self {
        case .readable: return ""
        case .cloud, .protectedAudio:
            return "For choreography, download your purchased copy to this device. If you don’t own the song, purchase it in the iTunes Store first."
        case .unavailable:
            return "Music didn’t provide readable audio. Try opening an unprotected copy in Files."
        case .tooLong:
            return "Resonance can analyze Music tracks up to 20 minutes long."
        }
    }
}

struct StageTrack {
    let item: MPMediaItem?
    let title: String
    let duration: Double
    let access: MusicAccess
    var asset: URL? { access.asset }

    // Resolve each item again when its turn comes in a playlist.
    init(_ item: MPMediaItem) {
        self.item = item
        title = item.title ?? ""
        duration = item.playbackDuration
        access = MusicAccess(duration: duration, protected: item.hasProtectedAsset,
                             url: item.assetURL, cloud: item.isCloudItem)
    }

    #if DEBUG
    init(fixture url: URL, duration: Double, title: String) {
        item = nil
        self.title = title
        self.duration = duration
        access = .readable(url)
    }
    #endif
}

enum MediaFailure: Error { case duration, unavailable, protected }

enum LocalAudio {
    // Read only authorized, unprotected library audio. The player retains
    // the original stereo track. The stage gets a temporary mono analysis mix.
    static func mono(_ url: URL) async throws -> Data {
        let asset = AVURLAsset(url: url)
        guard try await !asset.load(.hasProtectedContent) else { throw MediaFailure.protected }
        guard let track = try await asset.loadTracks(withMediaType: .audio).first else { throw MediaFailure.unavailable }
        do { return try read(asset, track, mix: false) }
        catch MediaFailure.unavailable {
            try Task.checkCancellation()
            return try read(asset, track, mix: true)
        }
    }

    private static func read(_ asset: AVAsset, _ track: AVAssetTrack, mix: Bool) throws -> Data {
        let reader = try AVAssetReader(asset: asset)
        let format: [String:Any] = [AVFormatIDKey:kAudioFormatLinearPCM, AVSampleRateKey:12000,
            AVNumberOfChannelsKey:1, AVLinearPCMBitDepthKey:16, AVLinearPCMIsFloatKey:false,
            AVLinearPCMIsBigEndianKey:false, AVLinearPCMIsNonInterleaved:false]
        let output: AVAssetReaderOutput
        if mix {
            output = AVAssetReaderAudioMixOutput(audioTracks: [track], audioSettings: format)
        } else {
            output = AVAssetReaderTrackOutput(track: track, outputSettings: format)
        }
        output.alwaysCopiesSampleData = false
        guard reader.canAdd(output) else { throw MediaFailure.unavailable }
        reader.add(output)
        guard reader.startReading() else { throw MediaFailure.unavailable }
        defer { if reader.status == .reading { reader.cancelReading() } }
        var data = Data()
        while let sample = output.copyNextSampleBuffer() {
            try Task.checkCancellation()
            if CMSampleBufferGetNumSamples(sample) == 0 { continue }
            guard let description = CMSampleBufferGetFormatDescription(sample),
                  let stream = CMAudioFormatDescriptionGetStreamBasicDescription(description)?.pointee,
                  stream.mSampleRate == 12000, stream.mChannelsPerFrame == 1, stream.mBitsPerChannel == 16,
                  let block = CMSampleBufferGetDataBuffer(sample) else { throw MediaFailure.unavailable }
            let length = CMBlockBufferGetDataLength(block)
            guard data.count + length <= 12000 * 2 * 1201 else { throw MediaFailure.duration }
            let offset = data.count
            data.count += length
            let result = data.withUnsafeMutableBytes { bytes in
                CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: length,
                                            destination: bytes.baseAddress!.advanced(by: offset))
            }
            if result != kCMBlockBufferNoErr { throw MediaFailure.unavailable }
        }
        guard reader.status == .completed, !data.isEmpty else { throw MediaFailure.unavailable }
        return data
    }
}

import XCTest
import WebKit
import AVFoundation
@testable import Resonance

final class StageTests: XCTestCase {
    @MainActor
    func testMusicSelectionWarning() throws {
        let remote = try XCTUnwrap(URL(string: "https://example.invalid/track"))
        let device = try XCTUnwrap(URL(string: "ipod-library://item/item.m4a?id=23"))
        var plays = 0
        func prompt(_ access: MusicAccess) -> MusicWarning? {
            MusicWarning(title: "Test Track", access: access) { plays += 1 }
        }
        let cloud = MusicAccess(duration: 180, protected: false, url: nil, cloud: true)
        let protected = MusicAccess(duration: 180, protected: true, url: device, cloud: false)
        XCTAssertEqual(cloud, .cloud)
        XCTAssertEqual(protected, .protectedAudio)
        XCTAssertEqual(MusicAccess(duration: 180, protected: false, url: remote, cloud: true), .cloud)
        for access in [cloud, protected] {
            let notice = try XCTUnwrap(prompt(access))
            let copy = notice.message
            for text in ["Test Track", "Ambient", "Apple Music subscription", "iTunes Store",
                         "download", "this device", "If you don’t own"] {
                XCTAssertTrue(copy.contains(text), copy)
            }
            // Presenting or dismissing a choice must leave the current song alone.
            _ = notice.alert
        }
        XCTAssertEqual(plays, 0)
        try XCTUnwrap(prompt(cloud)).play()
        XCTAssertEqual(plays, 1)
        for url in [device, URL(fileURLWithPath: "/audio.m4a")] {
            let available = MusicAccess(duration: 180, protected: false, url: url, cloud: true)
            XCTAssertEqual(available.asset, url)
            XCTAssertNil(prompt(available))
        }
        let long = MusicAccess(duration: 1201, protected: true, url: nil, cloud: true)
        XCTAssertEqual(long, .tooLong)
        let unknown = MusicAccess(duration: 180, protected: false, url: nil, cloud: false)
        XCTAssertEqual(unknown, .unavailable)
        for access in [long, unknown] {
            let notice = try XCTUnwrap(prompt(access))
            XCTAssertFalse(notice.message.contains("purchase"))
            XCTAssertFalse(notice.message.contains("iTunes Store"))
        }
    }

    @MainActor
    private func stage(in view: UIView) -> WKWebView? {
        if let web = view as? WKWebView { return web }
        for child in view.subviews {
            if let web = stage(in: child) { return web }
        }
        return nil
    }

    @MainActor
    func testBundledStageAndTransport() async throws {
        let deadline = Date().addingTimeInterval(80)
        var surface: WKWebView?
        while Date() < deadline {
            let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
            if let web = windows.compactMap({ stage(in: $0) }).first, !web.isLoading, web.url?.lastPathComponent == "index.html" {
                surface = web
                break
            }
            try await Task.sleep(nanoseconds: 200_000_000)
        }
        let web = try XCTUnwrap(surface)
        let result = try await web.callAsyncJavaScript("""
            const el=id=>document.getElementById(id);
            if(!el('busy').hidden) return el('busy').textContent;
            const gl=el('stage').getContext('webgl2');
            if(!gl||gl.isContextLost()) return 'No live WebGL 2 context';
            if(typeof window.resonanceEvent!=='function'||!window.webkit.messageHandlers.resonance)
                return 'Missing native connection';
            if(!['deviceMusic','load','tracks','nextSong','prevSong'].every(id=>el(id)?.offsetWidth>0))
                return 'Missing controls';
            const music=el('music');
            music.muted=true;
            try {
                await music.play();
                await new Promise(resolve=>setTimeout(resolve,1000));
                if(music.currentTime<=0||music.paused) return 'No audio progress';
            } finally { music.pause(); }
            // The player handles the asynchronous pause event before a paused seek
            // performs a synchronous draw. Otherwise the last frame may be cleared.
            for(let i=0;i<100 && el('play').ariaLabel!=='Play';i++)
                await new Promise(resolve=>setTimeout(resolve,50));
            if(el('play').ariaLabel!=='Play')return 'Pause did not complete';
            // Render a new frame, then sample it before WebKit clears the buffer.
            el('seek').value=32;
            el('seek').dispatchEvent(new Event('input'));
            const pixels=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight);
            gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            let lit=0;
            for(let i=0;i<pixels.length;i+=4)if(Math.max(pixels[i],pixels[i+1],pixels[i+2])>70)lit++;
            if(lit<100) return 'Dark canvas, '+lit+' lit pixels';
            if(!el('busy').hidden) return el('busy').textContent;
            if(Math.abs(music.currentTime-32)>.25) return 'Audio did not seek';
            return el('stage').toDataURL('image/jpeg',0.85);
            """, arguments: [:], in: nil, contentWorld: .page)
        let payload = try XCTUnwrap(result as? String)
        guard payload.hasPrefix("data:image/jpeg;base64,"),
              let data = Data(base64Encoded: String(payload.dropFirst(23))),
              let image = UIImage(data: data) else { return XCTFail(String(payload.prefix(200))) }
        let photo = XCTAttachment(image: image)
        photo.name = "Resonance stage"
        photo.lifetime = .keepAlways
        add(photo)
        #if targetEnvironment(simulator)
        if UIDevice.current.userInterfaceIdiom == .phone {
            XCTAssertGreaterThan(image.size.width, image.size.height)
            let portrait = try await web.callAsyncJavaScript("""
                const el=id=>document.getElementById(id);
                window.webkit.messageHandlers.resonance.postMessage({action:'rotate',portrait:true});
                for(let i=0;i<100&&innerWidth>=innerHeight;i++)
                    await new Promise(resolve=>setTimeout(resolve,50));
                await new Promise(resolve=>setTimeout(resolve,600));
                if(innerWidth>=innerHeight) return 'Still in landscape';
                for(const id of ['deviceMusic','tracks','load','settings','play','seek','nextSong','prevSong']){
                    const box=el(id).getBoundingClientRect();
                    if(box.left<0 || box.right>innerWidth || box.bottom>innerHeight || box.top<0)
                        return 'Outside portrait bounds: '+id;
                }
                el('seek').value=32;
                el('seek').dispatchEvent(new Event('input'));
                if(!el('busy').hidden)return el('busy').textContent;
                return el('stage').toDataURL('image/jpeg',0.85);
                """, arguments: [:], in: nil, contentWorld: .page)
            let text = try XCTUnwrap(portrait as? String)
            guard text.hasPrefix("data:image/jpeg;base64,"),
                  let data = Data(base64Encoded: String(text.dropFirst(23))),
                  let image = UIImage(data: data) else { return XCTFail(String(text.prefix(200))) }
            XCTAssertGreaterThan(image.size.height, image.size.width)
            let photo = XCTAttachment(image: image)
            photo.name = "Portrait stage"
            photo.lifetime = .keepAlways
            add(photo)
        }
        #endif
        let direction = try await web.callAsyncJavaScript("""
            const el=id=>document.getElementById(id),stage=el('stage');
            const touch=(type,x,y)=>stage.dispatchEvent(new PointerEvent(type,{pointerType:'touch',
                isPrimary:true,pointerId:7,clientX:x,clientY:y,bubbles:true}));
            const shot=time=>{
                el('seek').value=time;
                el('seek').dispatchEvent(new Event('input'));
                return stage.dataset.shot;
            };
            const initial=el('calm').checked;
            const expected='Main stage/Front row/Flyover/DJ booth';
            for(const reduced of [true,false]){
                el('calm').checked=reduced;
                const shots=[2,8,14,96].map(shot).join('/');
                if(shots!==expected)return shots;
            }
            el('calm').checked=initial;
            document.body.classList.add('idle');
            touch('pointerdown',200,180);touch('pointermove',204,183);touch('pointerup',204,183);
            if(document.body.classList.contains('idle')||el('viewName').textContent!=='Director')return 'Tap took control';
            touch('pointerdown',200,180);touch('pointermove',248,186);touch('pointerup',248,186);
            if(el('viewName').textContent!=='Orbit')return 'Drag failed';
            document.body.classList.add('idle');
            touch('pointerdown',200,180);touch('pointerup',200,180);
            const resume=el('resumeDirector'),box=resume.getBoundingClientRect(),music=el('music'),at=music.currentTime;
            if(resume.hidden||box.width===0||box.left<0||box.right>innerWidth||
               box.bottom>innerHeight||document.body.classList.contains('idle'))return 'Missing Resume Director';
            resume.click();
            if(!resume.hidden||el('viewName').textContent!=='Director'||stage.dataset.shot!=='DJ booth'||
                Math.abs(music.currentTime-at)>.1)return 'Did not resume the shot in place';
            return 'ok';
            """, arguments: [:], in: nil, contentWorld: .page)
        XCTAssertEqual(direction as? String, "ok")
        #if DEBUG
        try await exerciseMusicQueue(web)
        #endif
        // Test the web worker, its binary transport, and the ambient alternative
        // without prompting for access to the real Music library.
        let bridge = try await web.callAsyncJavaScript("""
            const el=id=>document.getElementById(id);
            const mix=new Int16Array(12000*20);
            for(let i=0;i<mix.length;i++)mix[i]=16000*Math.sin(.05*i)*Math.exp(-(i%6000)/800);
            const bytes=new Uint8Array(mix.buffer);
            const send=window.resonanceEvent;
            const load={type:'loading',duration:20,seed:'200',title:'Pulse',index:0,count:2};
            await send({...load,id:51});
            for(let i=0;i<bytes.length;i+=24576)
                await send({type:'samples',id:51,data:btoa(String.fromCharCode(...bytes.slice(i,i+24576)))});
            await send({type:'ready',id:51,mapped:true});
            const mapped=el('source').textContent;
            await send({...load,id:52,index:1});
            await send({type:'ready',id:52,mapped:false,reason:'Protected audio',guidance});
            if(!el('audioInfo').textContent.includes(guidance)||!el('meters').hidden||
               el('toast').hidden||!el('toast').textContent.includes(guidance))
                return 'Missing playlist explanation';
            await send({...load,id:53,index:1,warned:true});
            await send({type:'ready',id:53,mapped:false,reason:'Protected audio',guidance});
            if(el('toast').textContent.includes(guidance)||!el('audioInfo').textContent.includes(guidance))
                return 'The selection warning should only repeat in Show settings';
            return mapped+' / '+el('source').textContent;
            """, arguments: ["guidance":MusicAccess.protectedAudio.guidance], in: nil, contentWorld: .page)
        XCTAssertEqual(bridge as? String,"MUSIC · 1/2 / AMBIENT · 2/2")
        try await exerciseFilesQueue(web)
    }

    @MainActor
    private func exerciseFilesQueue(_ web: WKWebView) async throws {
        let result = try await web.callAsyncJavaScript("""
            const el=id=>document.getElementById(id), files=new DataTransfer(), music=el('music');
            const wait=async check=>{
                for(let i=0;i<150;i++){
                    if(check())return true;
                    await new Promise(resolve=>setTimeout(resolve,100));
                }
                return false;
            };
            // Generate two distinct pulse trains and pass them through the
            // same file-input change event as a multiselect in Files.
            for(const bpm of [120,150]){
                const rate=48000,n=18*rate,buffer=new ArrayBuffer(44+2*n);
                const view=new DataView(buffer),data=new Int16Array(buffer,44);
                const text=(k,s)=>[...s].forEach((ch,i)=>view.setUint8(k+i,ch.charCodeAt(0)));
                text(0,'RIFF');text(8,'WAVEfmt ');text(36,'data');
                for(const [k,v] of [[4,36+2*n],[16,16],[24,rate],[28,rate*2],[40,2*n]])
                    view.setUint32(k,v,true);
                for(const [k,v] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(k,v,true);
                for(let i=0;i<n;i++){
                    const at=i%(60*rate/bpm);
                    data[i]=Math.round(27000*Math.sin(2*Math.PI*82*at/rate)*Math.exp(-at/1800));
                }
                files.items.add(new File([buffer],(bpm===120?'01 First':'02 Second')+'.wav',{type:'audio/wav'}));
            }
            music.muted=true;
            el('file').files=files.files;
            el('file').dispatchEvent(new Event('change'));
            if(!await wait(()=>!el('library').hidden))return 'Files queue missing';
            el('monitor').hidden=false;
            document.querySelector('#trackList button').click();
            try {
                for(const bpm of [120,150]){
                    if(!await wait(()=>el('source').textContent==='LOCAL TRACK'&&
                       !el('meters').hidden&&el('readout').innerText.includes(bpm+' BPM')&&!music.paused&&music.currentTime>.4))
                        return 'Expected '+bpm+' BPM, got '+el('readout').innerText+' '+el('toast').textContent;
                    if(Math.abs(+el('seek').value-music.currentTime)>.38||music.currentTime>6)
                        return 'Files clock mismatch';
                    if(bpm===120){
                        el('seek').value=16.8;
                        el('seek').dispatchEvent(new Event('input'));
                    }
                }
                return 'ok';
            } finally {music.pause();el('monitor').hidden=true}
            """, arguments: [:], in: nil, contentWorld: .page)
        XCTAssertEqual(result as? String, "ok")
    }

    #if DEBUG
    @MainActor
    private func exerciseMusicQueue(_ web: WKWebView) async throws {
        let session = try XCTUnwrap(web.navigationDelegate as? StageSession)
        let files = try aacFixtures()
        defer { for file in files { try? FileManager.default.removeItem(at: file) } }
        var tracks: [StageTrack] = []
        for url in files {
            let seconds = try await AVURLAsset(url: url).load(.duration).seconds
            tracks.append(StageTrack(fixture: url, duration: seconds, title: tracks.isEmpty ? "First" : "Second"))
        }
        session.muteFixtures = true
        _ = try await web.evaluateJavaScript("document.getElementById('monitor').hidden=false; true")
        session.begin(count: tracks.count, at: 0) { tracks[$0] }
        for i in 0..<2 {
            let state = try await web.callAsyncJavaScript("""
                const el=id=>document.getElementById(id);
                for(let i=0;i<400;i++){
                    if(el('source').textContent===source&&el('play').ariaLabel==='Pause'&&+el('seek').value>.5)break;
                    await new Promise(resolve=>setTimeout(resolve,100));
                }
                const wave=el('wave'),ctx=wave.getContext('2d');
                const data=ctx.getImageData(0,Math.round(wave.height*.28),wave.width,1).data;
                let amplitude=0;
                for(let k=3;k<data.length;k+=4)if(data[k]>0)amplitude++;
                return {source:el('source').textContent,position:+el('seek').value,levels:amplitude,
                    camera:el('viewName').textContent,stats:el('readout').innerText,error:el('toast').textContent};
                """, arguments: ["source":"MUSIC · \(i+1)/2"], in: nil, contentWorld: .page)
            let values = try XCTUnwrap(state as? [String: Any])
            let pos = try XCTUnwrap(values["position"] as? Double)
            let stats = try XCTUnwrap(values["stats"] as? String)
            XCTAssertEqual(values["source"] as? String, "MUSIC · \(i+1)/2",String(describing:values))
            XCTAssertGreaterThan(values["levels"] as? Int ?? 0, 5)
            XCTAssertTrue(stats.contains(i == 0 ? "134 BPM" : "174 BPM"),stats)
            XCTAssertLessThan(pos, 8)
            XCTAssertEqual(pos,try XCTUnwrap(session.fixturePosition),accuracy:0.38)
            XCTAssertEqual(values["camera"] as? String,"Director")
            if i == 0 {
                // End naturally with a manual camera active. The new track must
                // reset the view, waveform, tempo, time and show together.
                _ = try await web.evaluateJavaScript("""
                    document.getElementById('view').click();
                    document.querySelector('[data-view="6"]').click();
                    const slider=document.getElementById('seek');
                    slider.value=+slider.max-1.2;
                    slider.dispatchEvent(new Event('input'));
                    true;
                    """)
            }
        }
        _ = try await web.evaluateJavaScript("""
            document.getElementById('monitor').hidden=true;
            document.getElementById('tracks').click();
            document.querySelector('#trackList button').click();
            document.getElementById('music').pause();true;
            """)
    }
    #endif

    // Read the same AAC assets packaged with the player, without relying on
    // a Music account, a permission prompt or a second bundled copy.
    private func aacFixtures() throws -> [URL] {
        let html = try String(contentsOf: XCTUnwrap(Bundle.main.url(forResource: "index", withExtension: "html")), encoding: .utf8)
        let audio = html.split(separator: "\"").filter { $0.utf8.count > 2_000_000 && $0.hasPrefix("AAAAHGZ0eX") }
        XCTAssertEqual(audio.count, 3)
        return try audio.prefix(2).map { field in
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".m4a")
            try XCTUnwrap(Data(base64Encoded: String(field))).write(to: url)
            return url
        }
    }

    @MainActor
    func testSupportAndPrivacy() async throws {
        XCTAssertEqual(ResonanceLinks.privacy.absoluteString, "https://metavert.io/privacy-policy")
        XCTAssertEqual(ResonanceLinks.terms.absoluteString, "https://metavert.io/terms-of-service")
        XCTAssertEqual(ResonanceLinks.support.absoluteString, "https://metavert.io/contact")
        XCTAssertEqual(ResonanceLinks.email.absoluteString, "mailto:support@metavert.io")
        let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
        let web = try XCTUnwrap(windows.compactMap { stage(in: $0) }.first)
        let session = try XCTUnwrap(web.navigationDelegate as? StageSession)
        let visible = try await web.evaluateJavaScript("""
        {const el=id=>document.getElementById(id);
         el('settings').click();
         const box=el('stageHelp').getBoundingClientRect();
         el('stageHelp').click();
         box.width>20&&box.height>=44&&box.y>0&&box.bottom<=innerHeight;}
        """)
        XCTAssertEqual(visible as? Bool,true)
        try await Task.sleep(nanoseconds: 650_000_000)
        XCTAssertTrue(session.showingHelp)
        session.showingHelp = false
        try await Task.sleep(nanoseconds: 500_000_000)
    }

    func testMusicAACConversion() async throws {
        let files = try aacFixtures()
        defer { for file in files { try? FileManager.default.removeItem(at: file) } }
        for file in files {
            let duration = try await AVURLAsset(url: file).load(.duration).seconds
            let mono = try await LocalAudio.mono(file)
            XCTAssertEqual(Double(mono.count) / 24000, duration, accuracy: 0.1)
            XCTAssertTrue(mono.contains { $0 != 0 })
        }
    }

    func testLocalAudioConversion() async throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".wav")
        defer { try? FileManager.default.removeItem(at: url) }
        let format = try XCTUnwrap(AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2))
        let buffer = try XCTUnwrap(AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 44100))
        buffer.frameLength = 44100
        for i in 0..<44100 {
            let v = Float(sin(Double(i) * 440 * 2 * .pi / 44100)) * 0.5
            buffer.floatChannelData![0][i] = v
            buffer.floatChannelData![1][i] = v
        }
        do {
            let file = try AVAudioFile(forWriting: url, settings: format.settings)
            try file.write(from: buffer)
        }
        let mix = try await LocalAudio.mono(url)
        XCTAssertEqual(Double(mix.count), 24000, accuracy: 200)
        XCTAssertTrue(mix.contains { $0 != 0 })
    }
}

// Keep local Xcode user data, profiles, archives and signing material out.
export const iosFiles=[
 'README.md','Info.plist','project.yml','mobile.css',
 'App/Resonance.swift','App/LocalAudio.swift','App/MusicBrowser.swift','Tests/StageTests.swift',
 'Resonance.xcodeproj/project.pbxproj','Resonance.xcodeproj/xcshareddata/xcschemes/Resonance.xcscheme',
 'Resources/index.html','Resources/Assets.xcassets/Contents.json',
 'Resources/Assets.xcassets/AppIcon.appiconset/Contents.json',
 'Resources/Assets.xcassets/AppIcon.appiconset/Resonance.png'
].map(path=>'ios/'+path);

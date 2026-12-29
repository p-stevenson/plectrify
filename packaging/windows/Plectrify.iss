#ifndef AppVersion
  #error AppVersion must be supplied with /DAppVersion=...
#endif
#ifndef StageDir
  #error StageDir must be supplied with /DStageDir=...
#endif
#ifndef OutputDir
  #define OutputDir "output"
#endif
#ifndef WebView2Installer
  #error WebView2Installer must be supplied with /DWebView2Installer=...
#endif
#ifndef VCRedistInstaller
  #error VCRedistInstaller must be supplied with /DVCRedistInstaller=...
#endif

[Setup]
AppId={{A7D2B4F0-4DF8-4B27-A8D7-7F6C5F9F1A01}
AppName=Plectrify
AppVersion={#AppVersion}
AppVerName=Plectrify {#AppVersion}
AppPublisher=60 Cycle
AppPublisherURL=https://github.com/60cycle/plectrify
AppSupportURL=https://github.com/60cycle/plectrify/issues
DefaultDirName={autopf}\Plectrify
DefaultGroupName=Plectrify
DisableProgramGroupPage=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
OutputDir={#OutputDir}
OutputBaseFilename=Plectrify-win-x64-setup
UninstallDisplayIcon={app}\Plectrify.exe
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ChangesAssociations=no
; Signing is intentionally disabled for the first release. A future release
; can add SignTool directives without changing the payload layout.

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
; Checked by default: the plugin is inert in Common Files until a DAW scans
; it, and a checkbox nobody notices is how a feature stays undiscovered. A
; standalone-only user unchecks it here.
Name: "vst3"; Description: "Install the Plectrify VST3 plug-in (run the same rig inside your DAW)"

[InstallDelete]
; Vite filenames are content-hashed, so an upgrade must replace the UI tree
; instead of merging the new payload with assets left by an older release.
Type: filesandordirs; Name: "{app}\ui"
; Older installers shipped plugins here; this one ships none.
Type: filesandordirs; Name: "{app}\plugins"
; Deliberately NOT gated on the vst3 task: the app and the plugin share one
; engine and its session/state formats, so a version-skewed pair must be
; unrepresentable — every install either replaces the bundle (task checked) or
; removes it (task unchecked). Unchecking on an upgrade therefore uninstalls
; the plugin rather than leaving last release's copy behind.
Type: filesandordirs; Name: "{commoncf64}\VST3\Plectrify.vst3"

[Files]
Source: "{#StageDir}\Plectrify.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StageDir}\ui\*"; DestDir: "{app}\ui"; Flags: ignoreversion recursesubdirs createallsubdirs
; Plectrify itself as a VST3, for DAWs. Self-contained: the bundle carries its
; own ui/ under Contents/Resources (see moduleResourceDir() in
; Source/app/AppPaths.h), because a Release binary has no source-tree fallback
; and must not depend on {app} existing. {commoncf64}\VST3 is the standard
; machine-wide VST3 folder every host scans; PrivilegesRequired=admin already
; covers writing it.
Source: "{#StageDir}\vst3\Plectrify.vst3\*"; DestDir: "{commoncf64}\VST3\Plectrify.vst3"; Flags: ignoreversion recursesubdirs createallsubdirs; Tasks: vst3
Source: "{#StageDir}\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StageDir}\JUCE_LICENSE.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StageDir}\THIRD_PARTY_NOTICES.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StageDir}\SOURCE_OFFER.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StageDir}\BUILD_INFO.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#WebView2Installer}"; DestDir: "{tmp}"; Flags: deleteafterinstall ignoreversion
Source: "{#VCRedistInstaller}"; DestDir: "{tmp}"; Flags: deleteafterinstall ignoreversion

[Icons]
Name: "{group}\Plectrify"; Filename: "{app}\Plectrify.exe"

[Run]
; Only when the runtime is not there yet (see WebView2RuntimeInstalled). The
; bootstrapper is the evergreen one: even with the runtime installed it goes
; to Microsoft's update service before it decides there is nothing to do,
; which on an update took longer than copying the files — all of it behind a
; progress bar Inno has already filled, since [Run] comes after the files.
; Microsoft's own guidance is to check the registry before running it. The
; VC++ redistributable is not gated: its installer exits at once when the
; installed copy is current, and the key it leaves has no reliable floor to
; compare the bundled version against.
Filename: "{tmp}\MicrosoftEdgeWebView2RuntimeInstallerX64.exe"; Parameters: "/silent /install"; StatusMsg: "Installing Microsoft WebView2 Runtime..."; Flags: waituntilterminated; Check: not WebView2RuntimeInstalled
Filename: "{tmp}\VC_redist.x64.exe"; Parameters: "/install /quiet /norestart"; StatusMsg: "Installing Microsoft Visual C++ Runtime..."; Flags: waituntilterminated
Filename: "{app}\Plectrify.exe"; Description: "Launch Plectrify"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; User data intentionally lives outside {app} and is preserved on uninstall.
; That includes plugins and tones an older version downloaded into
; {commonappdata}\Plectrify. Deleting the folder by hand removes them.
Type: filesandordirs; Name: "{app}\ui"
; The Plectrify VST3 was installed by this setup, so it goes with the app.
; Only the bundle: the shared {commoncf64}\VST3 folder belongs to every vendor
; on the machine.
Type: filesandordirs; Name: "{commoncf64}\VST3\Plectrify.vst3"

[Code]
{ Whether the WebView2 Runtime is installed, read the way Microsoft documents
  it: the Edge Update client key, per machine (in the 32-bit view, on every
  Windows) or per user, holding a version in `pv` other than 0.0.0.0. The
  evergreen runtime keeps itself current, so any installed version will do. }
function WebView2RuntimeInstalled: Boolean;
var
  Version: String;
begin
  Result := False;
  if RegQueryStringValue(HKLM32, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version)
     or RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version) then
    Result := (Version <> '') and (Version <> '0.0.0.0');
end;

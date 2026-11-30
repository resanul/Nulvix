; ZeroTrace Uninstaller - Inno Setup Script
; Generates a professional single-file Windows setup installer: ZeroTrace-Setup-v1.0.0.exe

#ifndef MyAppVersion
#define MyAppVersion "1.0.0"
#endif
#define MyAppName "ZeroTrace Uninstaller"
#define MyAppPublisher "Mir Resanul Karim"
#define MyAppURL "https://github.com/resanul/ZeroTrace"
#define MyAppExeName "ZeroTrace.exe"

[Setup]
; Basic Application Info
AppId={{5C1D89A4-32B8-4FE3-8892-A7F7C2B4B219}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} v{#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}/issues
AppUpdatesURL={#MyAppURL}/releases
AppCopyright=Copyright (C) 2026 Mir Resanul Karim
VersionInfoVersion={#MyAppVersion}
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName}
VersionInfoCopyright=Copyright (C) 2026 Mir Resanul Karim
VersionInfoProductName={#MyAppName}
VersionInfoProductVersion={#MyAppVersion}

; Installation Directory & Mode
DefaultDirName={autopf}\ZeroTrace
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
LicenseFile=..\LICENSE

; Output Configuration
OutputDir=..\publish
OutputBaseFilename=ZeroTrace-Setup-v{#MyAppVersion}
SetupIconFile=..\src\ZeroTrace.App\Assets\zerotrace.ico
UninstallDisplayIcon={app}\Assets\zerotrace.ico
UninstallDisplayName={#MyAppName}

; Compression (Ultra LZMA2 for smallest installer size)
Compression=lzma2/ultra64
SolidCompression=yes

; Architecture (Windows 10/11 x64)
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

; Permissions: ZeroTrace is a system uninstaller requiring Administrator rights
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=commandline

; Modern UI Style
WizardStyle=modern
DisableProgramGroupPage=auto

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
; Copy all published files and subdirectories
Source: "..\publish\ZeroTrace-v1.0.0-win-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\Assets\zerotrace.ico"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\Assets\zerotrace.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent shellexec

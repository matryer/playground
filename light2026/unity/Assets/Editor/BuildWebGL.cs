using UnityEditor;
using UnityEngine;

/// <summary>Builds the WebGL (Wasm) player into ../web/unity/ for Cloudflare
/// Static Assets. Serve the server + this build from one Worker.</summary>
public static class BuildWebGL
{
    [MenuItem("Light2026/Build WebGL (Wasm)")]
    public static void Build()
    {
        var opts = new BuildPlayerOptions
        {
            scenes = new[] { "Assets/Scenes/Light.unity" },
            locationPathName = "../web/unity/index.html",
            target = BuildTarget.WebGL,
            options = BuildOptions.None,
        };
        var report = BuildPipeline.BuildPlayer(opts);
        Debug.Log($"Light2026 WebGL build: {report.summary.result} ({report.summary.totalTime})");
    }
}

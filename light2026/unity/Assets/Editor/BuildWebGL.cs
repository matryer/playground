using UnityEditor;
using UnityEngine;

/// <summary>Builds the WebGL (Wasm) player into ../web/unity/ for Cloudflare
/// Static Assets. Batch mode:
///   Unity -batchmode -nographics -projectPath unity \
///     -executeMethod BuildWebGL.BuildFromScratch -logFile unity-build.log
/// BuildFromScratch generates the scene first, then builds.</summary>
public static class BuildWebGL
{
    [MenuItem("Light2026/Build WebGL (Wasm)")]
    public static void BuildFromScratch()
    {
        Light2026.SceneSetup.CreateScene();
        Build();
    }

    public static void Build()
    {
        var opts = new BuildPlayerOptions
        {
            scenes = new[] { Light2026.SceneSetup.ScenePath },
            locationPathName = "../web/unity", // directory; Unity writes index.html inside it
            target = BuildTarget.WebGL,
            options = BuildOptions.None,
        };
        var report = BuildPipeline.BuildPlayer(opts);
        Debug.Log($"Light2026 WebGL build: {report.summary.result} ({report.summary.totalTime})");
        if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded)
            throw new System.Exception($"WebGL build failed: {report.summary.result}");
    }
}

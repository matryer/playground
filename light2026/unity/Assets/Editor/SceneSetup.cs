using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering.Universal;
using UnityEngine.UI;

/// <summary>Generates Assets/Scenes/Light.unity programmatically (no hand-written
/// scene YAML) and sets up URP. Run from batch mode:
///   Unity -batchmode -projectPath unity -executeMethod Light2026.SceneSetup.CreateScene
/// or let BuildWebGL.BuildFromScratch do it before building.</summary>
namespace Light2026
{
    public static class SceneSetup
    {
        public const string ScenePath = "Assets/Scenes/Light.unity";

        [MenuItem("Light2026/Create Scene")]
        public static void CreateScene()
        {
            EnsureUrp();
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene);
            Directory.CreateDirectory("Assets/Scenes");

            // Top-down orthographic camera.
            var camGo = new GameObject("Main Camera");
            var cam = camGo.AddComponent<Camera>();
            camGo.transform.position = new Vector3(0, 30, 0);
            camGo.transform.rotation = Quaternion.Euler(90, 0, 0);
            cam.orthographic = true; cam.orthographicSize = 12; cam.farClipPlane = 60;
            cam.backgroundColor = new Color(0.09f, 0.06f, 0.03f);
            camGo.tag = "MainCamera";

            // Warm steampunk key light.
            var lightGo = new GameObject("Key Light");
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Directional;
            light.color = new Color(1f, 0.87f, 0.69f);
            light.intensity = 2.2f;
            light.shadows = LightShadows.Soft;
            lightGo.transform.rotation = Quaternion.Euler(45, -30, 0);

            // Arena floor: a 40x24 plane (matches the server world bounds).
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.name = "Arena Floor";
            floor.transform.localScale = new Vector3(4, 1, 2.4f);

            // Gameplay root: network + render + input.
            var root = new GameObject("WorldRoot");
            var client = root.AddComponent<NetworkClient>();
            root.AddComponent<GameRenderer>();
            root.AddComponent<InputSender>();

            // Minimal lobby UI: room code + Join.
            var canvasGo = new GameObject("LobbyUI");
            var canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvasGo.AddComponent<CanvasScaler>().uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            var title = new GameObject("Title");
            title.transform.SetParent(canvasGo.transform);
            var titleText = title.AddComponent<Text>();
            titleText.text = "🔆 LIGHT 2026 — enter room code, then Join";
            titleText.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            titleText.alignment = TextAnchor.MiddleCenter;
            titleText.rectTransform.anchorMin = new Vector2(0, 1); titleText.rectTransform.anchorMax = new Vector2(1, 1);
            titleText.rectTransform.offsetMin = new Vector2(0, -50); titleText.rectTransform.offsetMax = new Vector2(0, 0);

            var inputGo = new GameObject("RoomCode");
            inputGo.transform.SetParent(canvasGo.transform);
            inputGo.AddComponent<RectTransform>();
            var field = inputGo.AddComponent<InputField>();
            var fieldTextGo = new GameObject("Text");
            fieldTextGo.transform.SetParent(inputGo.transform);
            var fieldText = fieldTextGo.AddComponent<Text>();
            fieldText.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            fieldText.alignment = TextAnchor.MiddleCenter;
            fieldText.GetComponent<RectTransform>().anchorMin = Vector2.zero;
            fieldText.GetComponent<RectTransform>().anchorMax = Vector2.one;
            field.textComponent = fieldText;
            field.text = "DEMO";
            var frt = field.GetComponent<RectTransform>();
            frt.anchorMin = new Vector2(0.5f, 0.5f); frt.anchorMax = new Vector2(0.5f, 0.5f);
            frt.sizeDelta = new Vector2(220, 40); frt.anchoredPosition = new Vector2(0, 30);

            var buttonGo = new GameObject("JoinButton");
            buttonGo.transform.SetParent(canvasGo.transform);
            buttonGo.AddComponent<RectTransform>();
            var button = buttonGo.AddComponent<Button>();
            buttonGo.AddComponent<Image>();
            button.GetComponent<Image>().color = new Color(0.72f, 0.53f, 0.07f);
            var brt = button.GetComponent<RectTransform>();
            brt.anchorMin = new Vector2(0.5f, 0.5f); brt.anchorMax = new Vector2(0.5f, 0.5f);
            brt.sizeDelta = new Vector2(160, 44); brt.anchoredPosition = new Vector2(0, -30);
            var labelGo = new GameObject("Label");
            labelGo.transform.SetParent(buttonGo.transform);
            var label = labelGo.AddComponent<Text>();
            label.text = "Join"; label.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            label.alignment = TextAnchor.MiddleCenter;
            label.GetComponent<RectTransform>().anchorMin = Vector2.zero; label.GetComponent<RectTransform>().anchorMax = Vector2.one;

            var lobby = canvasGo.AddComponent<Lobby>();
            lobby.GetType().GetField("client", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)?.SetValue(lobby, client);
            lobby.GetType().GetField("roomCodeInput", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)?.SetValue(lobby, field);
            button.onClick.AddListener(lobby.Join);

            EditorSceneManager.SaveScene(scene, ScenePath);
            Debug.Log($"Light2026: scene written to {ScenePath}");
        }

        // URP asset creation is intentionally left to manual setup in the editor
        // (URP 17's renderer API changed; see unity/README.md). The generated
        // scene renders correctly with the built-in pipeline.
        static void EnsureUrp() => Debug.Log("Light2026: using built-in render pipeline (URP asset: manual setup, see README).");
    }
}

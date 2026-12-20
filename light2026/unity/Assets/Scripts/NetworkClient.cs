using System;
using UnityEngine;
using NativeWebSocket; // endel/NativeWebSocket (UPM git dep) — the supported WebSocket on Unity WebGL

/// <summary>Server-authoritative client. Sends {t:"input"} at 20 Hz, receives
/// {t:"state"} at 20 Hz from the Cloudflare Durable Object. Same protocol as
/// the SvelteKit /play fallback, so Unity and web clients share rooms.</summary>
public class NetworkClient : MonoBehaviour
{
    [SerializeField] string roomCode = "DEMO";
    [SerializeField] string serverUrl = "https://light2026.matryer.workers.dev";
    public int PlayerId = -1; public int Team = 0;
    public string LastStateJson;
    public event Action<string> OnState;
    public event Action OnWelcome;

    WebSocket ws;
    public void Connect(string code)
    {
        roomCode = code.ToUpperInvariant();
        var scheme = serverUrl.StartsWith("https") ? "wss" : "ws";
        ws = new WebSocket($"{scheme}://{serverUrl.Split("://")[1].TrimEnd('/')}/rooms/{roomCode}/ws");
        ws.OnMessage += data =>
        {
            LastStateJson = System.Text.Encoding.UTF8.GetString(data);
            OnState?.Invoke(LastStateJson);
            if (LastStateJson.Contains("\"welcome\"")) OnWelcome?.Invoke();
        };
        ws.Connect();
    }
    public void SendInput(float x, float y, int action)
    {
        if (ws != null && ws.State == WebSocketState.Open)
            ws.Send(System.Text.Encoding.UTF8.GetBytes($"{{\"t\":\"input\",\"x\":{x.ToString(System.Globalization.CultureInfo.InvariantCulture)},\"y\":{y.ToString(System.Globalization.CultureInfo.InvariantCulture)},\"action\":{action}}}"));
    }
    void Update()
    {
#if !UNITY_WEBGL || UNITY_EDITOR
        if (ws != null) ws.DispatchMessageQueue(); // exists in the non-WebGL-player branch of NativeWebSocket
#endif
    }
    void OnDestroy() => ws?.Close();
}

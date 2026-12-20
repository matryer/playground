using UnityEngine;
using UnityEngine.UI;

/// <summary>Minimal lobby: room code in, Connect() out. Create a room first at
/// https://light2026.matryer.workers.dev (or the SvelteKit /play page) and
/// share the 4-letter code — group play is up to 8 players, teams auto-balance.</summary>
public class Lobby : MonoBehaviour
{
    [SerializeField] NetworkClient client;
    [SerializeField] InputField roomCodeInput;
    public void Join() => client.Connect(string.IsNullOrWhiteSpace(roomCodeInput.text) ? "DEMO" : roomCodeInput.text);
}

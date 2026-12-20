using UnityEngine;

/// <summary>Sends movement + proximity interactions at 20 Hz. E = interact
/// (toggle laser / rotate mirror, server enforces 1.6 range), Q = build
/// mirror (3 minerals). Touch: virtual joystick + two buttons call Send().</summary>
public class InputSender : MonoBehaviour
{
    [SerializeField] NetworkClient client;
    public float TouchX, TouchY; public int TouchAction;
    float nextSend;

    void Update()
    {
        if (client.PlayerId < 0 || Time.time < nextSend) return;
        nextSend = Time.time + 0.05f;
        float x = Input.GetAxisRaw("Horizontal") + TouchX;
        float y = Input.GetAxisRaw("Vertical") + TouchY;
        int action = Input.GetKey(KeyCode.E) ? 1 : Input.GetKey(KeyCode.Q) ? 2 : TouchAction;
        client.SendInput(x, y, action);
    }
}

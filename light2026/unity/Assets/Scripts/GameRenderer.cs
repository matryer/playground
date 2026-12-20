using System;
using UnityEngine;
using Newtonsoft.Json.Linq;

/// <summary>Top-down URP renderer. The server owns all simulation; this only
/// draws state: brass/iron arena, glowing beam segments, mirror planes, rock
/// piles, bases and little brass automaton players. Photo-realistic look =
/// URP + global volume (fog, vignette, ACES), HDRI skybox, metallic PBR
/// materials, warm key light — see unity/README.md scene setup.</summary>
public class GameRenderer : MonoBehaviour
{
    [SerializeField] NetworkClient client;
    [SerializeField] Material brass, iron, rockMat, beamMat, teamRed, teamBlue;
    [SerializeField] Transform worldRoot;

    GameObject[] players = Array.Empty<GameObject>();
    GameObject[] mirrors = Array.Empty<GameObject>();
    GameObject[] rocks = Array.Empty<GameObject>();
    GameObject[] bases = Array.Empty<GameObject>();
    LineRenderer[] beams = Array.Empty<LineRenderer>();

    void Start() => client.OnState += Render;

    static int Cnt(JToken t) => t is JArray a ? a.Count : 0;

    static Vector3 P(JToken t) => new Vector3((float)t["x"], 0.1f, (float)t["y"]); // top-down: world Y -> scene Z

    GameObject[] Pool(int count, string name, Material mat, float size, ref GameObject[] current)
    {
        if (current.Length == count) return current;
        var arr = new GameObject[count];
        for (int i = 0; i < count; ++i)
        {
            var go = new GameObject($"{name}{i}");
            go.transform.SetParent(worldRoot);
            go.transform.localScale = Vector3.one * size;
            var mr = go.AddComponent<MeshRenderer>(); mr.material = mat;
            go.AddComponent<MeshFilter>().mesh = Resources.GetBuiltinResource<Mesh>("Cube.fbx");
            arr[i] = go;
        }
        foreach (var old in current) if (old) Destroy(old);
        current = arr;
        return arr;
    }

    void Render(string json)
    {
        var s = JObject.Parse(json);
        if (s["t"]?.ToString() != "state") return;

        players = Pool(Cnt(s["players"]), "player", brass, 0.8f, ref players);
        foreach (var p in s["players"])
        {
            var go = players[(int)p["id"]];
            go.transform.position = P(p["pos"]);
            go.GetComponent<Renderer>().material = (int)p["team"] == 0 ? teamRed : teamBlue;
            go.SetActive(p["alive"].Value<bool>());
        }

        mirrors = Pool(Cnt(s["mirrors"]), "mirror", brass, 1.2f, ref mirrors);
        foreach (var m in s["mirrors"])
        {
            var go = mirrors[(int)m["id"]];
            go.transform.position = P(m["pos"]);
            go.transform.rotation = Quaternion.Euler(0, -(float)m["angle"] * Mathf.Rad2Deg, 0);
            go.transform.localScale = new Vector3(1.2f, 0.08f, 0.12f);
        }

        rocks = Pool(Cnt(s["rocks"]), "rock", rockMat, 1f, ref rocks);
        foreach (var r in s["rocks"])
        {
            var go = rocks[(int)r["id"]];
            go.transform.position = P(r["pos"]);
            go.transform.localScale = Vector3.one * (float)r["radius"] * 2f;
            go.GetComponent<Renderer>().material = r["melted"].Value<bool>() ? iron : rockMat;
        }

        bases = Pool(Cnt(s["bases"]), "base", iron, 1f, ref bases);
        foreach (var b in s["bases"])
        {
            var go = bases[(int)b["id"]];
            go.transform.position = P(b["pos"]);
            go.transform.localScale = Vector3.one * (float)b["radius"] * 2f;
            go.GetComponent<Renderer>().material = (int)b["team"] == 0 ? teamRed : teamBlue;
        }

        if (beams.Length != (Cnt(s["beams"])))
        {
            foreach (var old in beams) if (old) Destroy(old.gameObject);
            beams = new LineRenderer[Cnt(s["beams"])];
            for (int i = 0; i < beams.Length; ++i)
            {
                var go = new GameObject($"beam{i}");
                go.transform.SetParent(worldRoot);
                var lr = go.AddComponent<LineRenderer>();
                lr.material = beamMat; lr.startWidth = lr.endWidth = 0.12f; lr.positionCount = 2;
                beams[i] = lr;
            }
        }
        for (int i = 0; i < beams.Length; ++i)
        {
            var seg = s["beams"][i];
            beams[i].SetPosition(0, P(seg["from"]));
            beams[i].SetPosition(1, P(seg["to"]));
        }
    }
}

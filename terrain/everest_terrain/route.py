import json
import urllib.request

from .geo import distance_m


def join_ways(ways):
    """Chain ways that share end points into one line."""
    line = list(ways[0])
    for way in ways[1:]:
        if way[0] != line[-1]:
            raise ValueError(f"Route has a gap between {line[-1]} and {way[0]}")
        line.extend(way[1:])
    return line


def snap_checkpoints(points, checkpoints, max_offset_m=150):
    """Attach each checkpoint to its nearest route point, in climbing order."""
    result, previous = [], -1
    for order, checkpoint in enumerate(checkpoints, start=1):
        at = (checkpoint["lon"], checkpoint["lat"])
        index = min(range(len(points)), key=lambda i: distance_m(points[i], at))
        offset = distance_m(points[index], at)
        if offset > max_offset_m:
            raise ValueError(f"{checkpoint['name']} is {offset:.0f} m from the route")
        if index <= previous:
            raise ValueError(f"{checkpoint['name']} is out of order on the route")
        previous = index
        result.append({**checkpoint, "order": order, "pointIndex": index})
    return result


def fetch_way(way_id, cache):
    """Return a way as [(lon, lat), ...], keeping a local copy."""
    path = cache / f"way-{way_id}.json"
    if not path.exists():
        url = f"https://api.openstreetmap.org/api/0.6/way/{way_id}/full.json"
        request = urllib.request.Request(url, headers={"User-Agent": "terrain-builder/1.0"})
        with urllib.request.urlopen(request, timeout=60) as response:
            path.write_bytes(response.read())
    elements = json.loads(path.read_text())["elements"]
    nodes = {e["id"]: (e["lon"], e["lat"]) for e in elements if e["type"] == "node"}
    way = next(e for e in elements if e["type"] == "way")
    return [nodes[n] for n in way["nodes"]]

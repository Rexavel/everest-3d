# Spec: Stage 1, the 3D mountain

Status: approved 2026-12-22, including the three test seams
Intended label: `ready-for-agent`
Related documents: the approved design document (whole product) and the stage 1 implementation plan (task order, exact values and tests)

## Problem Statement

People curious about Everest have to piece the climb together from flat maps, long articles and videos. It is hard to see how the camps relate to each other, how steep each section is, or how far a climber still has to go.

Existing 3D globes show the terrain but don't guide anyone along the route. They feel like mapping tools, and a first-time visitor doesn't know where to look.

## Solution

A free website that opens on a wide 3D view of Everest and flies the visitor along the South Col route, from Base Camp to the summit, one checkpoint at a time. Each flight pulls back, follows the route and pushes in on the next camp, with a wind whoosh and blowing snow.

Visitors can pull out to see the whole route, click any checkpoint, or take control of the camera themselves. If 3D can't run, they still get the route as a readable list.

Stage 1 is the foundation. Weather, time estimates and the machine learning model come in later stages.

## User Stories

### Opening
1. As a first-time visitor, I want to see the whole mountain when I arrive, so that I understand what the site is about.
2. As a first-time visitor, I want one obvious button to start, so that I don't have to work out the controls.
3. As a visitor, I want to choose sound on or off before starting, so that audio never surprises me.
4. As a visitor on a slow connection, I want to see that the mountain is loading, so that I don't think the site is broken.

### Guided journey
5. As a visitor, I want to move to the next checkpoint with one press, so that I can follow the climb in order.
6. As a visitor, I want to go back to the previous checkpoint, so that I can compare two camps.
7. As a visitor, I want the camera to follow the route between checkpoints, so that I can see the ground a climber covers.
8. As a visitor, I want the camera to pull back before moving in, so that I keep my sense of place.
9. As an impatient visitor, I want to press Next several times quickly and move that many checkpoints, so that I don't have to wait for every flight.
10. As a visitor at the summit, I want Next to be unavailable, so that I know the route has ended.
11. As a visitor at Base Camp, I want Previous to be unavailable, so that I know this is the start.
12. As a visitor resting at a camp, I want a gentle camera drift, so that the scene feels alive.

### See all
13. As a visitor, I want to zoom out to the full route from anywhere, so that I can see how the camps connect.
14. As a visitor in the wide view, I want to click a checkpoint and fly to it, so that I can jump to what interests me.
15. As a visitor in the wide view, I want readable labels that don't overlap, so that I can identify the camps.
16. As a visitor who has zoomed out, I want Next to continue from the last checkpoint I visited, so that I don't lose my place.
17. As a phone user, I want the whole route to fit after I rotate my screen, so that no camp is cut off.

### Free exploration
18. As a curious visitor, I want to drag to look around, so that I can study a face or ridge.
19. As a visitor, I want to zoom in and out, so that I can choose how much detail I see.
20. As a visitor, I want to pan sideways, so that I can explore beyond the current camp.
21. As a visitor, I want my input to interrupt a flight immediately, so that I feel in control.
22. As a visitor who has wandered off, I want one button back to the route, so that I can't get lost.
23. As a visitor, I want the camera to stay above ground and near the mountain, so that I never see broken scenery.

### Checkpoint information
24. As a visitor, I want each checkpoint's name and elevation, so that I know where I am on the climb.
25. As a visitor, I want elevations in metres, so that they match common expedition sources.
26. As a visitor, I want to see my position in the route, so that I know how much is left.
27. As a visitor, I want tents at the main camps, so that I get a sense of place.

### Sound and snow
28. As a visitor, I want a whoosh that follows the camera's speed, so that movement feels physical.
29. As a visitor, I want the whoosh to vary slightly, so that it doesn't become repetitive.
30. As a visitor, I want snow to streak past during a flight, so that it feels like moving through mountain wind.
31. As a visitor, I want a puff of snow to clear as I arrive, so that each camp has a reveal.
32. As a visitor, I want mute always in reach, so that I can silence the site at any moment.
33. As a visitor who switches tabs, I want the sound to stop, so that it doesn't play in the background.
34. As a visitor who returns to the tab, I want the flight to continue where it was, so that nothing jumps.

### Accessibility
35. As a visitor with motion sensitivity, I want flights replaced by fades, so that the site doesn't make me unwell.
36. As a visitor with motion sensitivity, I want streaks, puffs and drift turned off, so that the screen stays calm.
37. As a keyboard user, I want to complete the whole journey without a mouse, so that I'm not excluded.
38. As a screen reader user, I want the current checkpoint's name and elevation available as text, so that I can follow the route.

### Phones and performance
39. As a phone user, I want pinch and two-finger pan, so that the scene works as I expect.
40. As a phone user, I want information in a pull-up sheet, so that the mountain stays visible.
41. As a phone user, I want lighter terrain and fewer particles, so that the site stays smooth.
42. As a visitor on mobile data, I want a small download, so that the site opens quickly.

### When something goes wrong
43. As a visitor whose browser can't show 3D, I want the checkpoints as a list, so that the site is still useful.
44. As a visitor whose download fails, I want a clear message and a retry button, so that I can recover.
45. As a visitor whose browser blocks audio, I want everything else to work normally, so that sound is never a requirement.

### Trust and credit
46. As a visitor, I want a clear educational notice, so that I don't mistake the site for expedition advice.
47. As a data provider, I want visible credit, so that my licence terms are respected.

### Owner
48. As the owner, I want routes and checkpoints stored as data, so that I can add Kilimanjaro without rewriting the site.
49. As the owner, I want to rebuild all terrain files with one command, so that I can improve them or add a mountain.
50. As the owner, I want published elevations compared with the terrain, so that I know where the data disagrees.
51. As the owner, I want the site to run on free hosting, so that it costs nothing to keep online.
52. As the owner, I want the public code to hide my personal email, so that publishing doesn't expose it.

## Implementation Decisions

### Main parts
- **Terrain builder:** an offline Python tool that turns elevation, satellite and route data into static files. It never runs on the website.
- **Mountain loader:** reads those files and gives the site terrain heights, the route line and checkpoint positions.
- **Navigation state:** one store that knows whether the visitor is at the opening, in the wide view, flying, at a checkpoint or exploring freely.
- **Flight planner:** takes a start view, an end view and the route between them, and returns the camera's position at any moment.
- **Scene:** draws terrain, route, camps, sky and snow.
- **Whoosh:** generates wind sound in the browser, so there are no audio files to download or license.
- **Interface:** opening screen, controls, checkpoint panel, credits and the fallback list.

### Data
- Elevation comes from Copernicus GLO-30, at about 30 m detail. The surface image comes from Sentinel-2, at about 10 m.
- The route comes from OpenStreetMap. It has been checked: about 13.9 km, no gaps, within 100 m of every camp.
- Stage 1 has eight checkpoints: Base Camp, Camps 1 to 4, the Balcony, the South Summit and the summit. No code may assume that number.
- Published elevations are displayed. Markers sit on the terrain surface, and differences over 50 m are explained in a build report.
- Stage 1 uses static files only. The database arrives in stage 2.

### Navigation behaviour
- Next and Previous count from the current destination while flying, which makes repeated presses work.
- See all remembers the last checkpoint visited.
- Manual input cancels a flight immediately.
- Each new flight starts from the camera's actual position, so interruptions never cause a jump.
- Flights last 2.5 to 6 seconds and stay at least 60 m above the terrain.

### Effects
- Camera speed drives both the sound and the snow, so they always match.
- Motion blur is created by stretching snow into streaks. A full-screen blur would be costly on phones.
- Effects are decoration and will never represent a forecast.

### Technology and hosting
- Next.js, React Three Fiber and TypeScript, hosted on Vercel's free plan.
- The GitHub repository is public. Commits use a GitHub no-reply address.
- Creating the repository and deploying both need the owner's approval at the time.

### Limits
- First view under 8 MB on desktop and 5 MB on phones.
- 60 frames per second on desktop and 30 on phones.

## Testing Decisions

A good test checks what a visitor or a neighbouring part can observe. It should survive a rewrite of the internals.

### Proposed seams

1. **The website in a real browser (main seam).** Tests press buttons, drag, resize and block files, then check what appears. This covers navigation, fallbacks, phone layout, keyboard use and console errors.
2. **The camera logic (supporting seam).** Navigation state and the flight planner are tested directly with the real terrain files. A browser test can't reliably prove that hundreds of camera positions stay above ground, or that every flight is free of jumps.
3. **The terrain builder's output (supporting seam).** Tests check positions, heights, missing data and route order, because an error here would quietly put a camp in the wrong place.

Small calculations, such as sound level and snow amount for a given speed, get short direct tests under seam 2.

### Checked by eye, ear or measurement
- Whether the mountain looks right and the image lines up with the ridges.
- Whether the whoosh sounds natural.
- Frame rate on the Mac and on one real phone.
- Download size, using an automated check.

### Prior art
None. This is a new project, so these tests set the pattern for later stages.

## Out of Scope

- Weather, forecasts, the time slider, live sun position and the demo storm.
- Time estimates and summit windows.
- The machine learning model and scoreboard.
- The trek from Lukla to Base Camp, and dust effects at lower altitude.
- Blender camp models and the MapAnything experiment.
- Kilimanjaro or any other mountain.
- Accounts, payments, ads and first-person walking.

## Further Notes

- The terrain will look soft close up, because its detail is about 30 m. Modelled ground around the camps comes in stage 4.
- Camp positions are typical. They move every season, and so does the path through the icefall.
- The site must never suggest that a climb is safe.
- If this spec and the implementation plan disagree on an exact value, the plan wins. If they disagree on behaviour, the design document wins.

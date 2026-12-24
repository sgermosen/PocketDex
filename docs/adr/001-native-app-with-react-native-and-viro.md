# 001 · Native app with React Native, Expo and ViroReact

**Decision.** iOS and Android app in TypeScript with React Native and Expo. 3D and augmented reality with ViroReact (ARKit, ARCore, own C++ renderer).
The web target exists only as an automated test harness.

**Why.** The product needs real AR, sensors, store payments and genuine-app proofs, so it must be native. The rules engine, the server and the console are
TypeScript; one language lets few people (or agents) work everywhere. ViroReact is maintained, MIT-licensed and draws the same scene in 3D and in the real
room. Its WebAssembly build lets a container without a phone render the real engine.

**Not chosen.**
| Option | Reason |
|---|---|
| Unity | Best AR tooling, but a closed engine with licence risk, large builds, C#, weak for text-based agents and for ordinary app screens |
| Unreal | Too heavy for mid-range family phones |
| Godot | Open and pleasant, but AR on iOS and Android and store payments depend on small plugins |
| Flutter | Fine UI, but no maintained first-class AR and 3D engine |
| Native twice (Swift + Kotlin) | Best integration, double the work, two rules engines |
| Web app | No ARKit or ARCore on iPhones, no genuine-app proof, no store payments |

**Consequences.** Models must be plain glTF without compression. AR must be tested on real phones. If ViroReact ever stops, `src/stage` is the only folder that
knows it, and the models are engine-independent.

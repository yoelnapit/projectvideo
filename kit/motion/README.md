# Motion sources

The source data was obtained from the [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/), created with funding from NSF EIA-0196217. BVH conversions via Bruce Hahne, [cgspeed](https://sites.google.com/a/cgspeed.com/cgspeed/motion-capture), mirrored in [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap). See index.json for exact clip URLs and original SHA-256 hashes. Preserve attribution when sharing. Do not resell the source motion data.

The bank contains derived local rotation deltas for spine, head and arm swing at 30 Hz. The source is calibrated relative to frame zero and box filtered over four input samples. The optional body array stores 19 more angular channels covering pelvis, leg swing, shoulder, forearm and wrist motion. No root trajectory or contact labels are included. Rebuild with node kit/tools/build-motion-bank.mjs <directory-of-original-bvh-files>. Only the derived clips are needed during production.

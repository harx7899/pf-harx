Run everything from one empty work folder (outputs go to ./out):

1. `pip install bpy numpy pillow`; put MakeHuman's CC0 files in `mh/`: `base.obj`, `default.mhskel`, `default_weights.mhw`
   and the four `.target` files named in `body.py`.
2. `python scene.py` builds the hero, city and cape simulation (`scene.blend`, `cape.npz`).
3. `python render.py loop 0 1280 720 14 out`, then `loop 1,2,...59` and `scrub 0,1,...71` (`mkdir l0`, then `loop 0,0 1280 720 14 l0`); `python stills.py` for the close-ups.
4. `python assemble.py` grades the frames into `assets/film/`, then run `tools/build.py`.

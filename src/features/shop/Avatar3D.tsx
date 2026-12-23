"use client";

import { useEffect, useRef, useState } from "react";
import FitMannequin, { mannequinCategory, type MannequinItem } from "@/features/shop/FitMannequin";
import { loadFitProfile, type MeasurementValues } from "@/lib/fit";
import { getAuthUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";

export interface AvatarLook { base: "woman" | "man"; skin: string; eyes: string; hair: "none" | "buzz" | "short" | "afro" | "long"; hairColor: string }
export const DEFAULT_LOOK: AvatarLook = { base: "woman", skin: "#8d5a3b", eyes: "#3b2314", hair: "short", hairColor: "#17120f" };
const CLOTH: Record<string, string> = { top: "#2b3f78", bottom: "#3c4f3f", dress: "#6d3b4d", shoes: "#8a5a34" };

export default function Avatar3D({ items = [], look, measurements, className = "h-full w-full" }: { items?: MannequinItem[]; look?: AvatarLook; measurements?: MeasurementValues; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState<{ look?: AvatarLook; m?: MeasurementValues }>({});
  const [failed, setFailed] = useState(false);
  const l = { ...DEFAULT_LOOK, ...(look ?? saved.look) };
  const m: any = measurements ?? saved.m ?? {};
  const kinds = items.map((i) => mannequinCategory(i.category, i.title));
  const key = JSON.stringify([l, m, kinds]);

  useEffect(() => {
    if (look && measurements) return;
    const supabase = createClient();
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      const [p, row] = await Promise.all([loadFitProfile(supabase, user.id), supabase.from("fit_profiles").select("avatar").eq("user_id", user.id).maybeSingle()]);
      setSaved({ look: (row.data as any)?.avatar, m: p?.measurements });
    })().catch(() => {});
  }, [look, measurements]);

  useEffect(() => {
    let dispose = () => {};
    let cancelled = false;
    import("three").then((T) => {
      const el = host.current;
      if (cancelled || !el) return;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      el.appendChild(renderer.domElement);
      const scene = new T.Scene();
      const body = new T.Group();
      const sun = new T.DirectionalLight(0xffffff, 2.0);
      sun.position.set(1.5, 3, 4);
      sun.castShadow = true;
      scene.add(body, sun, new T.HemisphereLight(0xffffff, 0x444466, 1.6));

      const woman = l.base === "woman";
      const H = (m.height ?? (woman ? 165 : 176)) / 100;
      const heft = Math.sqrt((m.weight ?? 22 * H * H) / (22 * H * H));
      const rad = (v: number | undefined, d: number) => (v ?? d * heft) / 100 / (2 * Math.PI);

      // Realistic proportions based on anthropometric data
      const hip = rad(m.hips, woman ? 96 : 92),
            waist = rad(m.waist, woman ? 70 : 80),
            bust = rad(m.bust, woman ? 88 : 96),
            underbust = bust * 0.88;

      const neck = rad(m.neck, woman ? 31 : 37),
            thigh = rad(m.thigh, 54) * 0.95,
            calf = rad(m.calf, 35) * 0.95;

      const wide = m.shoulder ? m.shoulder / 200 : woman ? 0.18 : 0.21;

      const mat = (color: string, metal = 0, rough = 0.6) => new T.MeshStandardMaterial({ color, metalness: metal, roughness: rough });
      const skinMat = mat(l.skin, 0, 0.75);

      const add = (g: any, material: any, x = 0, y = 0, z = 0, s: [number, number, number] = [1, 1, 1]) => {
        const mesh = new T.Mesh(g, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(...s);
        body.add(mesh);
        return mesh;
      };

      const ball = (r: number) => new T.SphereGeometry(r, 48, 32);

      const limb = (a: number[], b: number[], r1: number, r2: number, material: any) => {
        const from = new T.Vector3(...(a as [number, number, number])), to = new T.Vector3(...(b as [number, number, number]));
        const dir = from.clone().sub(to);
        const mesh = new T.Mesh(new T.CylinderGeometry(r1, r2, dir.length(), 32), material);
        mesh.position.copy(from.clone().add(to).multiplyScalar(0.5));
        mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
        body.add(mesh);
        add(ball(r1), material, a[0], a[1], a[2]);
        add(ball(r2), material, b[0], b[1], b[2]);
        return mesh;
      };

      const shell = (points: number[][], material: any, k = 1, squish = 0.72) =>
        add(new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r * k, y * H)), 64), material, 0, 0, 0, [1, 1, squish]);

      // --- Body Construction ---
      const hips = [[0.02, 0.46], [hip * 0.85, 0.47], [hip, 0.52], [waist, 0.62]];
      const chest = [[waist, 0.62], [underbust, 0.68], [bust, 0.72], [wide * 0.95, 0.79], [wide * 0.75, 0.815], [neck, 0.84]];

      // Base Skin Shell
      shell([...hips, ...chest.slice(1)], skinMat);

      // Neck
      limb([0, 0.82 * H, 0], [0, 0.89 * H, 0], neck, neck * 0.9, skinMat);

      const arm = (m.sleeve ?? H * 34) / 100;
      const physicsItems: { mesh: any; type: string }[] = [];

      for (const s of [-1, 1]) {
        const sh = [s * wide, 0.79 * H, 0],
              wr = [s * (wide + 0.12), 0.79 * H - arm, 0.05];

        const hipAt = [s * hip * 0.5, 0.49 * H, 0],
              knee = [s * hip * 0.52, 0.27 * H, -0.01],
              ankle = [s * hip * 0.54, 0.04 * H, 0.02];

        // Arms & Legs
        limb(sh, wr, 0.042 * heft, 0.022, skinMat);
        add(ball(0.032), skinMat, wr[0], wr[1] - 0.04, wr[2], [0.8, 1.4, 0.6]);
        limb(hipAt, knee, thigh, calf, skinMat);
        limb(knee, ankle, calf, 0.032, skinMat);

        // Shoes
        if (kinds.includes("shoes")) {
          const shoeMat = mat(CLOTH.shoes, 0.1, 0.5);
          add(ball(0.052), shoeMat, ankle[0], 0.025 * H, 0.06, [1.1, 0.75, 2.2]);
        } else {
          add(ball(0.05), skinMat, ankle[0], 0.025 * H, 0.05, [1, 0.7, 2]);
        }

        // Clothing Physics & Draping
        if (kinds.includes("top")) {
          const topMat = mat(CLOTH.top, 0, 0.8);
          // Sleeve draping: slightly wider at shoulder, tapered at wrist, adds "folds"
          const sMesh = limb(sh, [s * (wide + 0.06), 0.79 * H - arm * 0.52, 0.02], 0.058 * heft, 0.048, topMat);
          physicsItems.push({ mesh: sMesh, type: "sleeve" });
        }

        if (kinds.includes("bottom")) {
          const botMat = mat(CLOTH.bottom, 0, 0.8);
          // Pants draping: adds volume around thighs and ankles
          const l1 = limb(hipAt, knee, thigh * 1.15, calf * 1.2, botMat);
          const l2 = limb(knee, ankle, calf * 1.2, 0.055, botMat);
          physicsItems.push({ mesh: l1, type: "pant" }, { mesh: l2, type: "pant" });
        }
      }

      // Outer Clothing Shells
      if (kinds.includes("dress")) {
        shell([[hip * 1.6, 0.3], [hip * 1.12, 0.52], ...chest.slice(0, 3)], mat(CLOTH.dress, 0, 0.7), 1.06, 0.75);
      } else {
        if (kinds.includes("top")) shell([[hip * 1.04, 0.55], ...chest], mat(CLOTH.top, 0, 0.8), 1.08, 0.75);
        if (kinds.includes("bottom")) shell(hips, mat(CLOTH.bottom, 0, 0.8), 1.06, 0.75);
        else shell(hips.slice(0, 3), mat("#2a2a30", 0, 0.9), 1.03, 0.72); // Underwear/Inner

        if (woman && !kinds.includes("top")) {
          shell(chest.slice(0, 3).map(([r, y]) => [r, y === 0.62 ? 0.67 : y]), mat("#2a2a30", 0, 0.9), 1.03, 0.72);
        }
      }

      // Head & Face
      const r = 0.064 * H, hy = 0.93 * H;
      const head = add(ball(r), skinMat, 0, hy, 0, [0.88, 1.15, 1.0]);

      for (const s of [-1, 1]) {
        // Eyes
        add(ball(r * 0.15), mat("#fdfdfd", 0, 0.1), s * r * 0.33, hy + r * 0.12, r * 0.85, [1.3, 0.8, 0.6]);
        add(ball(r * 0.08), mat(l.eyes, 0.2, 0.1), s * r * 0.33, hy + r * 0.12, r * 0.93);
        // Brows
        add(ball(r * 0.16), mat(l.hairColor, 0, 0.9), s * r * 0.34, hy + r * 0.35, r * 0.88, [1.5, 0.2, 0.3]);
        // Ears
        add(ball(r * 0.22), skinMat, s * r * 0.9, hy, -r * 0.1, [0.4, 1.1, 0.7]);
      }
      // Nose & Mouth
      add(ball(r * 0.15), skinMat, 0, hy - r * 0.1, r * 0.95, [0.8, 1.2, 0.9]);
      add(ball(r * 0.22), mat("#7d3f3a", 0, 0.4), 0, hy - r * 0.5, r * 0.82, [1.4, 0.4, 0.45]);

      // Hair
      if (l.hair !== "none") {
        const hairMat = mat(l.hairColor, 0, 0.85);
        const size = l.hair === "afro" ? 1.38 : l.hair === "buzz" ? 1.03 : 1.12;
        const cap = new T.SphereGeometry(r * size, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.58);
        cap.rotateX(-0.4);
        add(cap, hairMat, 0, hy + r * 0.15, -r * 0.05, [0.95, 1.15, 1.05]);
        if (l.hair === "long") {
          add(new T.CylinderGeometry(r * 1.05, r * 1.3, r * 3.5, 48, 1, true, Math.PI / 2, Math.PI), hairMat, 0, hy - r * 1.2, -r * 0.1);
        }
      }

      const camera = new T.PerspectiveCamera(28, 1, 0.1, 20);
      camera.position.set(0, H * 0.55, H * 2.3);
      camera.lookAt(0, H * 0.5, 0);

      const clock = new T.Clock();
      let frame: number;
      const draw = () => {
        const time = clock.getElapsedTime();
        // Subtle "idle" animation (breathing & slight sway)
        body.position.y = Math.sin(time * 0.8) * 0.003;
        body.rotation.z = Math.sin(time * 0.4) * 0.005;

        // Dynamic Draping (Clothing Physics)
        physicsItems.forEach(({ mesh, type }) => {
          const scale = 1 + Math.sin(time * 1.2) * 0.008;
          if (type === "sleeve") mesh.scale.set(scale, 1, scale);
          if (type === "pant") mesh.scale.set(scale * 1.02, 1, scale * 1.02);
        });

        renderer.render(scene, camera);
        frame = requestAnimationFrame(draw);
      };
      draw();

      const resize = new ResizeObserver(() => {
        const { clientWidth: w, clientHeight: h } = el;
        if (!w || !h) return;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      });
      resize.observe(el);

      const turn = (e: PointerEvent) => { if (e.buttons || e.pointerType === "touch") { body.rotation.y += e.movementX * 0.012; } };
      el.addEventListener("pointermove", turn);

      dispose = () => {
        cancelAnimationFrame(frame);
        resize.disconnect();
        el.removeEventListener("pointermove", turn);
        body.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); });
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    }).catch(() => setFailed(true));
    return () => { cancelled = true; dispose(); };
  }, [key]);

  if (failed) return <FitMannequin items={items} className={className} />;
  return <div ref={host} role="img" aria-label="3D avatar, drag to rotate" className={`${className} touch-pan-y cursor-grab`} />;
}

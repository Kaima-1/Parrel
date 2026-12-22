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
      const sun = new T.DirectionalLight(0xffffff, 1.8);
      sun.position.set(1, 2, 3);
      scene.add(body, sun, new T.HemisphereLight(0xffffff, 0x333344, 1.4));
      const woman = l.base === "woman";
      const H = (m.height ?? (woman ? 165 : 176)) / 100;
      const heft = Math.sqrt((m.weight ?? 22 * H * H) / (22 * H * H));
      const rad = (v: number | undefined, d: number) => (v ?? d * heft) / 100 / (2 * Math.PI);
      const hip = rad(m.hips, woman ? 98 : 94), waist = rad(m.waist, woman ? 72 : 82), bust = rad(m.bust, woman ? 90 : 98);
      const neck = rad(m.neck, woman ? 32 : 38), thigh = rad(m.thigh, 55), calf = rad(m.calf, 36);
      const wide = m.shoulder ? m.shoulder / 200 : woman ? 0.185 : 0.22;
      const mat = (color: string) => new T.MeshStandardMaterial({ color, roughness: 0.7 });
      const add = (g: any, color: string, x = 0, y = 0, z = 0, s: [number, number, number] = [1, 1, 1]) => {
        const mesh = new T.Mesh(g, mat(color));
        mesh.position.set(x, y, z);
        mesh.scale.set(...s);
        body.add(mesh);
      };
      const ball = (r: number) => new T.SphereGeometry(r, 32, 24);
      const limb = (a: number[], b: number[], r1: number, r2: number, color: string) => {
        const from = new T.Vector3(...(a as [number, number, number])), to = new T.Vector3(...(b as [number, number, number]));
        const dir = from.clone().sub(to);
        const mesh = new T.Mesh(new T.CylinderGeometry(r1, r2, dir.length(), 24), mat(color));
        mesh.position.copy(from.clone().add(to).multiplyScalar(0.5));
        mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
        body.add(mesh);
        add(ball(r1), color, a[0], a[1], a[2]);
        add(ball(r2), color, b[0], b[1], b[2]);
      };
      const shell = (points: number[][], color: string, k = 1) =>
        add(new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r * k, y * H)), 48), color, 0, 0, 0, [1, 1, 0.72]);
      const hips = [[0.02, 0.46], [hip * 0.9, 0.48], [hip, 0.52], [waist, 0.62]];
      const chest = [[waist, 0.62], [bust, 0.72], [wide * 0.95, 0.79], [wide * 0.75, 0.815], [neck, 0.84]];
      shell([...hips, ...chest.slice(1)], l.skin);
      limb([0, 0.82 * H, 0], [0, 0.88 * H, 0], neck, neck, l.skin);
      const arm = (m.sleeve ?? H * 34) / 100;
      for (const s of [-1, 1]) {
        const sh = [s * wide, 0.78 * H, 0], wr = [s * (wide + 0.1), 0.78 * H - arm, 0.02];
        const hipAt = [s * hip * 0.52, 0.49 * H, 0], knee = [s * hip * 0.55, 0.27 * H, 0], ankle = [s * hip * 0.58, 0.04 * H, 0];
        limb(sh, wr, 0.045 * heft, 0.025, l.skin);
        add(ball(0.033), l.skin, wr[0], wr[1] - 0.04, wr[2], [0.8, 1.4, 0.6]);
        limb(hipAt, knee, thigh, calf, l.skin);
        limb(knee, ankle, calf, 0.035, l.skin);
        add(ball(0.05), kinds.includes("shoes") ? CLOTH.shoes : l.skin, ankle[0], 0.025 * H, 0.05, [1, 0.7, 2]);
        if (kinds.includes("top")) limb(sh, [s * (wide + 0.05), 0.78 * H - arm * 0.5, 0.01], 0.055 * heft, 0.042, CLOTH.top);
        if (kinds.includes("bottom")) {
          limb(hipAt, knee, thigh * 1.12, calf * 1.15, CLOTH.bottom);
          limb(knee, ankle, calf * 1.15, 0.05, CLOTH.bottom);
        }
      }
      if (kinds.includes("dress")) shell([[hip * 1.5, 0.3], [hip * 1.08, 0.52], ...chest.slice(0, 3)], CLOTH.dress, 1.05);
      else {
        if (kinds.includes("top")) shell([[hip * 1.02, 0.55], ...chest], CLOTH.top, 1.07);
        if (kinds.includes("bottom")) shell(hips, CLOTH.bottom, 1.05);
        else shell(hips.slice(0, 3), "#2a2a30", 1.02);
        if (woman && !kinds.includes("top")) shell(chest.slice(0, 3).map(([r, y]) => [r, y === 0.62 ? 0.68 : y]), "#2a2a30", 1.02);
      }
      const r = 0.062 * H, hy = 0.925 * H;
      add(ball(r), l.skin, 0, hy, 0, [0.88, 1.12, 0.95]);
      for (const s of [-1, 1]) {
        add(ball(r * 0.14), "#f4f1ec", s * r * 0.33, hy + r * 0.1, r * 0.85, [1.3, 0.8, 0.6]);
        add(ball(r * 0.075), l.eyes, s * r * 0.33, hy + r * 0.1, r * 0.93);
        add(ball(r * 0.15), l.hairColor, s * r * 0.34, hy + r * 0.32, r * 0.87, [1.5, 0.25, 0.4]);
        add(ball(r * 0.2), l.skin, s * r * 0.88, hy, 0, [0.5, 1.2, 0.8]);
      }
      add(ball(r * 0.14), l.skin, 0, hy - r * 0.12, r * 0.95, [0.8, 1.3, 1]);
      add(ball(r * 0.2), "#7d3f3a", 0, hy - r * 0.48, r * 0.82, [1.5, 0.45, 0.5]);
      if (l.hair !== "none") {
        const size = l.hair === "afro" ? 1.35 : l.hair === "buzz" ? 1.02 : 1.09;
        const cap = new T.SphereGeometry(r * size, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.55);
        cap.rotateX(-0.5);
        add(cap, l.hairColor, 0, hy + r * 0.1, -r * 0.05, [0.92, 1.12, 1]);
        if (l.hair === "long") add(new T.CylinderGeometry(r, r * 1.2, r * 3, 32, 1, true, Math.PI / 2, Math.PI), l.hairColor, 0, hy - r, -r * 0.1);
      }
      const camera = new T.PerspectiveCamera(30, 1, 0.1, 20);
      camera.position.set(0, H * 0.52, H * 2.25);
      camera.lookAt(0, H * 0.5, 0);
      const draw = () => renderer.render(scene, camera);
      const resize = new ResizeObserver(() => {
        const { clientWidth: w, clientHeight: h } = el;
        if (!w || !h) return;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        draw();
      });
      resize.observe(el);
      const turn = (e: PointerEvent) => { if (e.buttons || e.pointerType === "touch") { body.rotation.y += e.movementX * 0.012; draw(); } };
      el.addEventListener("pointermove", turn);
      dispose = () => {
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

"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ARENA_H, ARENA_W } from "@/lib/game/constants";
import { canDeploy, deployCard, startMatch, update } from "@/lib/game/engine";
import { getCard } from "@/lib/game/cards";
import { render, type HoverInfo } from "@/lib/game/render";
import { commit, getState, getServerSnapshot, getSnapshot, subscribe } from "@/lib/game/store";
import {
  applyGuestSnapshot,
  flipYForGuest,
  serializeState,
  type NetSnapshot,
} from "@/lib/game/net";
import { P2PClient, type ConnStatus, type NetRole } from "@/lib/game/p2p";
import type { GameState } from "@/lib/game/types";
import { GameHUD } from "./GameHUD";
import { ElixirBar } from "./ElixirBar";
import { CardDeck } from "./CardDeck";
import { StartScreen } from "./StartScreen";
import { GameOverModal } from "./GameOverModal";

export function Arena() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoverRef = useRef<HoverInfo | null>(null);
  const p2pRef = useRef<P2PClient | null>(null);
  const netRoleRef = useRef<NetRole>("local");
  const lastSyncRef = useRef(0);

  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const [netStatus, setNetStatus] = useState<ConnStatus>("idle");
  const [netRole, setNetRole] = useState<NetRole>("local");
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [joinInput, setJoinInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    netRoleRef.current = netRole;
  }, [netRole]);

  // ---- game loop + canvas ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(ARENA_W * dpr);
    canvas.height = Math.round(ARENA_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    let last = performance.now();
    let lastUi = 0;

    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      const state = getState();
      if (state.status === "playing") {
        // Only the host / local-AI runs the authoritative simulation.
        // The guest renders snapshots received over the data channel.
        if (netRoleRef.current !== "guest") {
          update(state, dt);
        }
      }
      // Host broadcasts state to the guest ~20 Hz — including status changes
      // (game start / game over / restart) so the guest stays in sync.
      if (netRoleRef.current === "host" && p2pRef.current?.isConnected()) {
        if (now - lastSyncRef.current > 50) {
          lastSyncRef.current = now;
          p2pRef.current.send({ type: "state", state: serializeState(state) });
        }
      }
      render(ctx, state, hoverRef.current);
      if (now - lastUi > 33) {
        lastUi = now;
        commit();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---- cleanup P2P on unmount ----
  useEffect(() => {
    return () => {
      p2pRef.current?.close();
      p2pRef.current = null;
    };
  }, []);

  // ---- P2P helpers ----
  function ensureP2P(): P2PClient {
    let p2p = p2pRef.current;
    if (p2p) return p2p;
    p2p = new P2PClient();
    p2p.onStatus = (s) => {
      setNetStatus(s);
      if (s === "disconnected" || s === "error") {
        const state = getState();
        if (state.status === "playing") {
          state.status = "menu";
          commit();
        }
        setNotice(s === "error" ? "Connection failed" : "Opponent disconnected");
        setNetRole("local");
        netRoleRef.current = "local";
        setRoomCode(null);
      }
    };
    p2p.onRoomCode = (code) => setRoomCode(code);
    p2p.onPeerLeave = () => {
      const state = getState();
      if (state.status === "playing") {
        state.status = "menu";
        commit();
      }
      setNotice("Opponent left the game");
      setNetRole("local");
      netRoleRef.current = "local";
      setRoomCode(null);
    };
    p2p.onMessage = (msg) => {
      const state = getState();
      if (msg.type === "state" && netRoleRef.current === "guest") {
        applyGuestSnapshot(state, msg.state as NetSnapshot);
        commit();
      } else if (msg.type === "deploy" && netRoleRef.current === "host") {
        if (msg.handIndex != null && msg.x != null && msg.y != null) {
          deployCard(state, "enemy", msg.handIndex, msg.x, msg.y);
          commit();
        }
      }
    };
    p2pRef.current = p2p;
    return p2p;
  }

  function handleStartAI() {
    p2pRef.current?.close();
    p2pRef.current = null;
    setNetRole("local");
    netRoleRef.current = "local";
    setNetStatus("idle");
    setRoomCode(null);
    setNotice(null);
    const state = getState();
    startMatch(state);
    commit();
  }

  function handleCreateRoom() {
    setNotice(null);
    setJoinInput("");
    setNetRole("host");
    netRoleRef.current = "host";
    ensureP2P().createRoom();
  }

  function handleJoinRoom() {
    const code = joinInput.trim();
    if (!code) return;
    setNotice(null);
    setNetRole("guest");
    netRoleRef.current = "guest";
    ensureP2P().joinRoom(code);
  }

  function handleStartP2P() {
    const state = getState();
    startMatch(state);
    commit();
    p2pRef.current?.send({ type: "start" });
  }

  function handleCancelP2P() {
    p2pRef.current?.close();
    p2pRef.current = null;
    setNetRole("local");
    netRoleRef.current = "local";
    setNetStatus("idle");
    setRoomCode(null);
    setNotice(null);
  }

  // ---- input ----
  function toVirtual(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ARENA_W;
    const y = ((e.clientY - rect.top) / rect.height) * ARENA_H;
    return { x, y };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const state = getState();
    if (state.status !== "playing" || state.selectedHandIndex === null) {
      hoverRef.current = null;
      return;
    }
    const { x, y } = toVirtual(e);
    const def = getCard(state.playerHand[state.selectedHandIndex]);
    hoverRef.current = {
      x,
      y,
      isSpell: def.type === "spell",
      radius: def.type === "spell" ? def.spellRadius : 0,
      valid: canDeploy(state, "player", x, y, def.type === "spell"),
    };
  }

  function handlePointerLeave() {
    hoverRef.current = null;
  }

  function handleCanvasClick(e: React.PointerEvent<HTMLCanvasElement>) {
    const state = getState();
    if (state.status !== "playing" || state.selectedHandIndex === null) return;
    const { x, y } = toVirtual(e);

    if (netRoleRef.current === "guest") {
      // Guest sends the deploy command to the host. The guest's view is
      // y-flipped relative to the host's authoritative state, so flip y.
      const gameY = flipYForGuest(y);
      p2pRef.current?.send({
        type: "deploy",
        handIndex: state.selectedHandIndex,
        x,
        y: gameY,
      });
      state.selectedHandIndex = null;
      hoverRef.current = null;
      commit();
      return;
    }

    deployCard(state, "player", state.selectedHandIndex, x, y);
    hoverRef.current = null;
    commit();
  }

  function handleSelectCard(index: number) {
    const state = getState();
    if (state.status !== "playing") return;
    const def = getCard(state.playerHand[index]);
    if (state.elixir.player + 1e-6 < def.cost) return;
    state.selectedHandIndex = state.selectedHandIndex === index ? null : index;
    hoverRef.current = null;
    commit();
  }

  const showStart =
    snap.status === "menu" ||
    netStatus === "creating" ||
    netStatus === "waiting" ||
    netStatus === "joining" ||
    netStatus === "connecting" ||
    netStatus === "error" ||
    netStatus === "disconnected";

  return (
    <div className="relative mx-auto w-full max-w-[400px] select-none">
      <GameHUD
        status={snap.status}
        tick={snap.tick}
        matchDuration={snap.matchDuration}
        doubleElixirStart={snap.doubleElixirStart}
        playerCrowns={snap.playerCrowns}
        enemyCrowns={snap.enemyCrowns}
      />

      <div className="relative overflow-hidden border-x border-slate-800 bg-emerald-900">
        <canvas
          ref={canvasRef}
          className="block w-full touch-none"
          style={{ aspectRatio: `${ARENA_W} / ${ARENA_H}` }}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerDown={handleCanvasClick}
        />
        {showStart && (
          <StartScreen
            netStatus={netStatus}
            netRole={netRole}
            roomCode={roomCode}
            joinInput={joinInput}
            notice={notice}
            onJoinInputChange={setJoinInput}
            onStartAI={handleStartAI}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onStartP2P={handleStartP2P}
            onCancelP2P={handleCancelP2P}
          />
        )}
        {(snap.status === "won" || snap.status === "lost" || snap.status === "draw") && (
          <GameOverModal
            status={snap.status}
            playerCrowns={snap.playerCrowns}
            enemyCrowns={snap.enemyCrowns}
            netRole={netRole}
            onRestart={netRole === "guest" ? handleStartAI : netRole === "host" ? handleStartP2P : handleStartAI}
          />
        )}
      </div>

      <div className="space-y-2 rounded-b-xl bg-slate-900/95 p-2">
        <ElixirBar elixir={snap.elixirPlayer} />
        <CardDeck
          hand={snap.playerHand}
          queue={snap.playerQueue}
          selected={snap.selectedHandIndex}
          elixir={snap.elixirPlayer}
          onSelect={handleSelectCard}
        />
      </div>
    </div>
  );
}

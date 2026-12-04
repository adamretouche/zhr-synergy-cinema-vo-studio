/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface WorkspaceLayout {
  sidebarWidth: number;
  podcastPanelWidthPct: number;
  podcastTextareaHeight: number;
  directorPanelWidthPct: number;
  directorTextareaHeight: number;
  theme?: 'dark' | 'light';
}

export interface WorkspacePreset {
  id: string;
  name: string;
  layout: WorkspaceLayout;
  updatedAt?: string;
}

export const DEFAULT_WORKSPACE_LAYOUT: WorkspaceLayout = {
  sidebarWidth: 300,
  podcastPanelWidthPct: 38,
  podcastTextareaHeight: 520,
  directorPanelWidthPct: 38,
  directorTextareaHeight: 360,
  theme: 'dark',
};

const ACTIVE_LAYOUT_KEY = 'synergy_active_workspace_layout_v1';

export function loadActiveWorkspaceLayout(): WorkspaceLayout {
  try {
    const raw = localStorage.getItem(ACTIVE_LAYOUT_KEY);
    if (!raw) return { ...DEFAULT_WORKSPACE_LAYOUT };
    const parsed = JSON.parse(raw);
    return {
      sidebarWidth: clamp(Number(parsed.sidebarWidth) || DEFAULT_WORKSPACE_LAYOUT.sidebarWidth, 220, 480),
      podcastPanelWidthPct: clamp(Number(parsed.podcastPanelWidthPct) || DEFAULT_WORKSPACE_LAYOUT.podcastPanelWidthPct, 25, 58),
      podcastTextareaHeight: clamp(Number(parsed.podcastTextareaHeight) || DEFAULT_WORKSPACE_LAYOUT.podcastTextareaHeight, 180, 900),
      directorPanelWidthPct: clamp(Number(parsed.directorPanelWidthPct) || DEFAULT_WORKSPACE_LAYOUT.directorPanelWidthPct, 25, 58),
      directorTextareaHeight: clamp(Number(parsed.directorTextareaHeight) || DEFAULT_WORKSPACE_LAYOUT.directorTextareaHeight, 160, 900),
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return { ...DEFAULT_WORKSPACE_LAYOUT };
  }
}

export function saveActiveWorkspaceLayout(layout: WorkspaceLayout): void {
  try {
    localStorage.setItem(ACTIVE_LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // ignore storage errors
  }
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

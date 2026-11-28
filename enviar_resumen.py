"""Webhook: envía cada mañana las 5 historias más cubiertas al canal del curso.

Variables de entorno (configúralas como *secrets* en GitHub):
  DISCORD_WEBHOOK_URL                 webhook de entrada de un canal de Discord
  SLACK_WEBHOOK_URL                   webhook de entrada de Slack
  TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID
  RADAR_APP_URL                       enlace a la app publicada

Suscripciones por tema o país: suscripciones.json (ver suscripciones.ejemplo.json).
Cada suscripción indica qué variable de entorno tiene su webhook y qué temas o
países quiere; solo recibe historias que coinciden.

  python enviar_resumen.py               # envía
  python enviar_resumen.py --probar      # imprime el mensaje sin enviarlo
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

import pandas as pd
import requests

from radar import db
from radar.paises import nombres_iso

APP = os.environ.get("RADAR_APP_URL", "https://radar-global.streamlit.app")


def top_historias(horas: int = 36, n: int = 5, temas: list[str] | None = None,
                  paises: list[str] | None = None) -> pd.DataFrame:
    h = db.cargar_tabla("historias")
    if h.empty:
        return h
    fin = pd.to_datetime(h["fecha_fin"], utc=True).max()
    h = h[pd.to_datetime(h["fecha_fin"], utc=True) >= fin - pd.Timedelta(hours=horas)]
    if temas:
        h = h[h["temas"].map(lambda ts: any(t in list(ts) for t in temas))]
    if paises:
        h = h[h["paises"].map(lambda ps: any(p in list(ps) for p in paises))]
    return h.sort_values(["n_medios", "n_notas"], ascending=False).head(n)


def armar_mensaje(h: pd.DataFrame, titulo: str = "🧭 Radar Global · lo más cubierto hoy") -> str:
    nombre = nombres_iso()
    lineas = [f"**{titulo}**", ""]
    for k, r in enumerate(h.itertuples(), 1):
        paises = ", ".join(nombre.get(p, p) for p in list(r.paises)[:3])
        resumen = r.resumen if isinstance(r.resumen, str) and r.resumen != r.titulo else ""
        lineas.append(f"**{k}. {r.titulo}**")
        lineas.append(f"{r.n_medios} medios ({', '.join(list(r.medios)[:4])}) · {paises}")
        if resumen:
            lineas.append(f"> {resumen[:280]}")
        lineas.append(f"<{r.url_principal}>")
        lineas.append("")
    lineas.append(f"Más historias, mapa y briefing: {APP}")
    lineas.append("_Resumen automático: verifica en las notas originales._")
    return "\n".join(lineas)


def enviar(texto: str, discord: str | None = None, slack: str | None = None,
           tg_token: str | None = None, tg_chat: str | None = None) -> list[str]:
    hechos = []
    if discord:
        for trozo in [texto[i:i + 1900] for i in range(0, len(texto), 1900)]:  # límite de Discord: 2000
            requests.post(discord, json={"content": trozo}, timeout=20).raise_for_status()
        hechos.append("discord")
    if slack:
        requests.post(slack, json={"text": texto.replace("**", "*")}, timeout=20).raise_for_status()
        hechos.append("slack")
    if tg_token and tg_chat:
        requests.post(f"https://api.telegram.org/bot{tg_token}/sendMessage",
                      json={"chat_id": tg_chat, "text": texto.replace("**", ""), "disable_web_page_preview": True},
                      timeout=20).raise_for_status()
        hechos.append("telegram")
    return hechos


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--probar", action="store_true")
    a = ap.parse_args()

    msg = armar_mensaje(top_historias())
    if a.probar:
        print(msg)
    else:
        hechos = enviar(msg, os.environ.get("DISCORD_WEBHOOK_URL"), os.environ.get("SLACK_WEBHOOK_URL"),
                        os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID"))
        print("Resumen general enviado a:", hechos or "ningún canal (no hay webhooks configurados)")

    ruta = Path("suscripciones.json")
    if ruta.exists():
        for s in json.loads(ruta.read_text(encoding="utf-8")):
            h = top_historias(temas=s.get("temas"), paises=s.get("paises"), n=s.get("n", 3))
            if h.empty:
                continue
            m = armar_mensaje(h, f"🧭 Radar Global · alerta: {s['nombre']}")
            if a.probar:
                print("\n---", s["nombre"], "---\n" + m)
                continue
            url = os.environ.get(s["webhook_env"])
            if url:
                enviar(m, discord=url) if "discord" in url else enviar(m, slack=url)
                print("Alerta enviada:", s["nombre"])


if __name__ == "__main__":
    main()

import { GoogleGenAI } from "@google/genai"
import { env } from "./config"

let client: GoogleGenAI | null = null
export const gemini = () => (client ??= new GoogleGenAI({ apiKey: env("GOOGLE_GENERATIVE_AI_API_KEY"), httpOptions: { apiVersion: "v1beta" } }))

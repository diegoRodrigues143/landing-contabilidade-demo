// Lista os pedidos de proposta recebidos (o que o dono do site veria).
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(process.env.LEADS_DB || new URL("../dados/contatos.db", import.meta.url).pathname.slice(1), { readOnly: true });
console.table(db.prepare("SELECT id, criado_em, nome, email, telefone, perfil, plano FROM contatos ORDER BY id DESC LIMIT 50").all());

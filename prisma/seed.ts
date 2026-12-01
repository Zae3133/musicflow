import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;

  if (!email || !password) {
    console.log(
      "Seed: aucun compte de démonstration créé. Définissez DEMO_EMAIL et DEMO_PASSWORD pour en créer un (aucune donnée fictive n'est générée).",
    );
    return;
  }

  const user = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    create: {
      email: email.toLowerCase(),
      name: "Démo MusicFlow",
      passwordHash: await bcrypt.hash(password, 12),
    },
    update: {},
  });

  console.log(`Seed: compte ${user.email} prêt (aucune connexion ni statistique fictive).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

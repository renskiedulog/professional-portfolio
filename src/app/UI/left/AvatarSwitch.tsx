"use client";
import { useState } from "react";
import Image from "next/image";
import { Mascot } from "./Mascot";
import { RefreshCw } from "lucide-react";

const AvatarSwitch = () => {
  const [mascot, setMascot] = useState(false);

  return (
    <>
      {mascot ? (
        <Mascot
          directions="/mascots/me-directions.webp"
          reactions="/mascots/me-reactions.webp"
          size={112}
          label="Cartoon Renato that follows your cursor"
        />
      ) : (
        <Image
          src="/me.webp"
          alt="renato-dulog"
          className="object-cover object-bottom size-28 rounded-full border"
          loading="eager"
          fetchPriority="high"
          width={100}
          height={100}
        />
      )}
      <button
        type="button"
        onClick={() => setMascot((m) => !m)}
        aria-label={mascot ? "Show photo" : "Show cartoon"}
        className="absolute bottom-2 left-2 size-5 rounded-full border-2 border-primary/70 bg-background text-primary flex items-center justify-center !z-50 hover:scale-110 transition"
      >
        <RefreshCw className="size-2.5" />
      </button>
    </>
  );
};

export default AvatarSwitch;

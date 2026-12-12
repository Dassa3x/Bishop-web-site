import React from "react";
import { motion } from "framer-motion";

interface TechStoreFishingProps {
    imageSrc?: string;
    className?: string;
}

export const TechStoreFishing: React.FC<TechStoreFishingProps> = ({
    imageSrc = "/hero/store.webp",
    className = "",
}) => {
    return (
        <div className={`relative select-none ${className}`}>
            {/* Base 3D Store Image */}
            <img
                src={imageSrc}
                alt="Bishop Technologies Store"
                className="w-full h-auto block relative z-10 pointer-events-none"
            />

            {/* 2x Scaled-Up Complete 3D-Matched SVG Overlay */}
            <svg
                viewBox="0 0 400 400"
                className="absolute inset-0 w-full h-full z-20 pointer-events-none overflow-visible"
            >
                <defs>
                    <filter id="stickman3dShadow" x="-30%" y="-30%" width="160%" height="160%">
                        <feDropShadow dx="2" dy="3.5" stdDeviation="2" floodColor="#0f172a" floodOpacity="0.35" />
                    </filter>
                </defs>

                {/* 1. Tackle Box (Bag) */}
                <g transform="translate(222, 106) scale(2.9)" filter="url(#stickman3dShadow)">
                    <polygon points="5,0 12,2.5 7,5 0,2.5" fill="#475569" />
                    <polygon points="0,2.5 7,5 7,9.5 0,7" fill="#1e293b" />
                    <polygon points="7,5 12,2.5 12,7 7,9.5" fill="#334155" />
                    <path d="M4.5 1.8 L6.5 1 L8.5 1.8" stroke="#94a3b8" strokeWidth="1" fill="none" />
                </g>

                {/* 2. Stickman - Hip strictly locked at (282, 123) */}
                <g transform="translate(282, 123) scale(3.3)" filter="url(#stickman3dShadow)">
                    {/* Contact Shadow directly under hips on roof ledge */}
                    <ellipse cx="1" cy="0.5" rx="6" ry="2.2" fill="#0f172a" opacity="0.3" />

                    {/* Hip Joint Circle so legs and torso never show a gap */}
                    <circle cx="0.5" cy="0" r="1.8" fill="#0f172a" />

                    {/* Left Leg - Locked at Hip (0,0) with explicit 0px 0px transformOrigin */}
                    <g transform="translate(0, 0)">
                        <motion.g
                            style={{ transformOrigin: "0px 0px" }}
                            animate={{ rotate: [-4, 8, -4] }}
                            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                        >
                            <path
                                d="M 0 0 L 4 2 L 3 14"
                                stroke="#1e293b"
                                strokeWidth="2.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                fill="none"
                            />
                        </motion.g>
                    </g>

                    {/* Right Leg - Locked at Hip (1.5, -0.3) with explicit 0px 0px transformOrigin */}
                    <g transform="translate(1.5, -0.3)">
                        <motion.g
                            style={{ transformOrigin: "0px 0px" }}
                            animate={{ rotate: [8, -4, 8] }}
                            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                        >
                            <path
                                d="M 0 0 L 4.5 2 L 3.5 14"
                                stroke="#0f172a"
                                strokeWidth="2.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                fill="none"
                            />
                        </motion.g>
                    </g>

                    {/* Upper Body + Head + Rod - Locked at Hip (0,0) */}
                    <motion.g
                        style={{ transformOrigin: "0px 0px" }}
                        animate={{ rotate: [-2.5, 3.5, -2.5] }}
                        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                    >
                        {/* Torso */}
                        <path
                            d="M 0 0 Q -2 -6 -1 -11"
                            stroke="#0f172a"
                            strokeWidth="3"
                            strokeLinecap="round"
                            fill="none"
                        />
                        {/* Head */}
                        <circle cx="-1" cy="-17.5" r="5.2" fill="#0f172a" />
                        {/* 3D Highlight */}
                        <circle cx="-2.5" cy="-19" r="1.4" fill="#475569" opacity="0.65" />
                        {/* Eye */}
                        <circle cx="1.4" cy="-17.5" r="1" fill="#ffffff" />

                        {/* Arms holding rod */}
                        <path
                            d="M -1 -9 L 7 -7 L 13 -10"
                            stroke="#1e293b"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                        />

                        {/* Fishing Rod */}
                        <path
                            d="M 4 -6 Q 22 -17 40 -27"
                            stroke="#334155"
                            strokeWidth="2"
                            strokeLinecap="round"
                            fill="none"
                        />
                        {/* Fishing Reel */}
                        <circle cx="11" cy="-9" r="2.2" fill="#64748b" />
                    </motion.g>
                </g>

                {/* 3. Solid Smooth Fishing Line (No dashes) */}
                <motion.line
                    x1="414"
                    x2="414"
                    stroke="#475569"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    animate={{
                        y1: [34, 46, 34],
                        y2: [235, 130, 235],
                    }}
                    transition={{
                        duration: 4,
                        repeat: Infinity,
                        ease: "easeInOut",
                    }}
                />

                {/* 4. Hook & GPU - Hook stays strictly welded to line tip (0,0); GPU sways below hook */}
                <g transform="translate(414, 0)" filter="url(#stickman3dShadow)">
                    <motion.g
                        animate={{
                            y: [235, 130, 235],
                        }}
                        transition={{
                            duration: 4,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    >
                        {/* Hook welded directly to line end (0,0) - Does NOT detach */}
                        <path
                            d="M 0 -1 L 0 13 A 6.5 6.5 0 1 1 -10 11"
                            stroke="#334155"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            fill="none"
                        />

                        {/* GPU hangs from the hook curve (at 0, 14) and sways gently */}
                        <g transform="translate(0, 14)">
                            <motion.g
                                style={{ transformOrigin: "0px 0px" }}
                                animate={{ rotate: [-5, 6, -5] }}
                            >
                                <g transform="translate(-30, 2) rotate(14) scale(2.5)">
                                    {/* 3D Depth Edge */}
                                    <rect x="1" y="1.5" width="26" height="14" rx="2.5" fill="#0f172a" />
                                    {/* Front Shroud */}
                                    <rect
                                        x="0"
                                        y="0"
                                        width="26"
                                        height="14"
                                        rx="2.5"
                                        fill="#1e293b"
                                        stroke="#38bdf8"
                                        strokeWidth="1"
                                    />
                                    {/* Dual RGB Fans */}
                                    <circle cx="7.5" cy="7" r="4.2" fill="#0f172a" stroke="#a855f7" strokeWidth="1.3" />
                                    <circle cx="18.5" cy="7" r="4.2" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.3" />
                                    <circle cx="7.5" cy="7" r="1.2" fill="#e879f9" />
                                    <circle cx="18.5" cy="7" r="1.2" fill="#38bdf8" />
                                    {/* PCIe Gold Connector */}
                                    <rect x="4" y="14" width="14" height="2" rx="0.5" fill="#facc15" />

                                    {/* Sparkles */}
                                    <motion.circle
                                        cx="-3"
                                        cy="3"
                                        r="1.4"
                                        fill="#38bdf8"
                                        animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.3, 0.8] }}
                                        transition={{ duration: 1.5, repeat: Infinity }}
                                    />
                                    <motion.circle
                                        cx="29"
                                        cy="11"
                                        r="1.4"
                                        fill="#e879f9"
                                        animate={{ opacity: [1, 0.2, 1], scale: [1.3, 0.8, 1.3] }}
                                        transition={{ duration: 1.5, repeat: Infinity }}
                                    />
                                </g>
                            </motion.g>
                        </g>
                    </motion.g>
                </g>
            </svg>
        </div>
    );
};
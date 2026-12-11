import React from "react";

/**
 * Modern UV Store monogram icon + optional wordmark.
 */
export const UVLogoMark = ({ size = 36, inverted = false }) => {
  const bg = inverted ? "#ffffff" : "#0d3422";
  const uStroke = inverted ? "#0d3422" : "#ffffff";
  const vStroke = inverted ? "#15803d" : "#6ee7b7";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="flex-shrink-0 shadow-sm rounded-xl"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill={bg} />
      <rect
        x="3.5"
        y="3.5"
        width="57"
        height="57"
        rx="13"
        stroke={inverted ? "#0d3422" : "#ffffff"}
        strokeOpacity="0.16"
        strokeWidth="1.5"
      />
      <path
        d="M15 20V35C15 41.0751 19.4772 45 25 45C30.5228 45 35 41.0751 35 35V20"
        stroke={uStroke}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M35 20L42.5 44L50 20"
        stroke={vStroke}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

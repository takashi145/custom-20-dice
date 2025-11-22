
import React from 'react';
import { Text } from '@react-three/drei';
import { Vector3, Quaternion } from 'three';
import { COLORS, FONT_URL } from '../constants';

interface FaceTextProps {
	position: Vector3;
	quaternion: Quaternion;
	text: string;
	color: string;
}

export const FaceText: React.FC<FaceTextProps> = ({ position, quaternion, text, color }) => {
	// Dynamic font size and truncation
	let fontSize = 0.6;
	let displayText = text;

	if (text.length > 6) {
		displayText = text.substring(0, 6) + '...';
		fontSize = 0.25; // Smaller for truncated text
	} else if (text.length > 4) {
		fontSize = 0.28; // Significantly smaller for 5-6 chars
	} else if (text.length > 2) {
		fontSize = 0.35; // Smaller for 3-4 chars
	} else if (text.length > 1) {
		fontSize = 0.5; // Slightly smaller for 2 chars
	}

	// Reduce offset to be very close to the surface to prevent "floating" look
	// while still avoiding z-fighting.
	const offset = new Vector3(0, 0, 0.02);
	offset.applyQuaternion(quaternion);
	const finalPosition = position.clone().add(offset);

	return (
		<Text
			position={finalPosition}
			quaternion={quaternion}
			font={FONT_URL}
			fontSize={fontSize}
			color={color}
			anchorX="center"
			anchorY="middle"
			outlineWidth={0.0}
		>
			{displayText}
		</Text>
	);
};

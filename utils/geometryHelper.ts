import * as THREE from 'three';
import { FaceData } from '../types';

export const generateFaceData = (radius: number, facesData: { text: string; color: string }[]): FaceData[] => {
	const geometry = new THREE.IcosahedronGeometry(radius, 0);
	const posAttribute = geometry.attributes.position;
	const indexAttribute = geometry.index;

	const faces: FaceData[] = [];

	if (!posAttribute) {
		console.error("Geometry missing position attribute");
		return [];
	}

	// Icosahedron has 20 faces
	// Handle both indexed and non-indexed geometry
	const count = indexAttribute ? indexAttribute.count : posAttribute.count;

	for (let i = 0; i < count; i += 3) {
		let idx0 = i;
		let idx1 = i + 1;
		let idx2 = i + 2;

		if (indexAttribute) {
			idx0 = indexAttribute.getX(i);
			idx1 = indexAttribute.getX(i + 1);
			idx2 = indexAttribute.getX(i + 2);
		}

		const vA = new THREE.Vector3().fromBufferAttribute(posAttribute, idx0);
		const vB = new THREE.Vector3().fromBufferAttribute(posAttribute, idx1);
		const vC = new THREE.Vector3().fromBufferAttribute(posAttribute, idx2);

		// Calculate Center (Centroid)
		const center = new THREE.Vector3()
			.addVectors(vA, vB)
			.add(vC)
			.divideScalar(3);

		// Calculate Normal
		// (B - A) x (C - A)
		const ab = new THREE.Vector3().subVectors(vB, vA);
		const ac = new THREE.Vector3().subVectors(vC, vA);
		const normal = new THREE.Vector3().crossVectors(ab, ac).normalize();

		// Determine Orientation (Quaternion)
		// We want the text to lie on the plane defined by the normal.
		// Local Z = normal
		// Local Y = direction from center to vA (so text points "up" towards a vertex)
		// Local X = Y x Z

		const zAxis = normal.clone();
		const yAxis = new THREE.Vector3().subVectors(vA, center).normalize();
		const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();

		// Re-cross to ensure perfect orthogonality
		yAxis.crossVectors(zAxis, xAxis).normalize();

		const matrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
		const quaternion = new THREE.Quaternion().setFromRotationMatrix(matrix);

		const faceIndex = i / 3;
		const data = facesData[faceIndex] || { text: '', color: '#000000' };

		faces.push({
			id: faceIndex,
			center,
			normal,
			quaternion,
			text: data.text,
			color: data.color
		});
	}

	return faces;
};

/**
 * Calculates the rotation needed to align the face most pointing "UP" 
 * to be perfectly aligned with the global UP vector (0, 1, 0).
 */
export const getSnapRotation = (currentQuaternion: THREE.Quaternion, faces: FaceData[]): THREE.Quaternion | null => {
	// 1. Apply current rotation to all face normals to find real-world normals
	let maxDot = -Infinity;
	let bestFaceNormal = new THREE.Vector3();

	const up = new THREE.Vector3(0, 1, 0);

	for (const face of faces) {
		const worldNormal = face.normal.clone().applyQuaternion(currentQuaternion);
		const dot = worldNormal.dot(up);
		if (dot > maxDot) {
			maxDot = dot;
			bestFaceNormal = worldNormal;
		}
	}

	// If already very close, no need to snap hard, but we return the target anyway

	// 2. Calculate quaternion to rotate bestFaceNormal to Up
	const rotationAxis = new THREE.Vector3().crossVectors(bestFaceNormal, up).normalize();
	const angle = bestFaceNormal.angleTo(up);

	const correctionQ = new THREE.Quaternion().setFromAxisAngle(rotationAxis, angle);

	// Target = Correction * Current
	return correctionQ.multiply(currentQuaternion);
};

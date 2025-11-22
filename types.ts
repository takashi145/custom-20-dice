
import { Vector3, Quaternion } from 'three';

export interface FaceData {
	id: number;
	center: Vector3;
	normal: Vector3;
	quaternion: Quaternion;
	text: string;
	color: string;
}

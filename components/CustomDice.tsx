
import React, { useRef, useMemo, useCallback, useEffect, useImperativeHandle, forwardRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Icosahedron } from '@react-three/drei';
import { generateFaceData, getSnapRotation } from '../utils/geometryHelper';
import { FaceText } from './FaceText';
import { COLORS } from '../constants';

interface CustomDiceProps {
	faces: { text: string; color: string }[];
}

export interface CustomDiceRef {
	roll: () => void;
}

export const CustomDice = forwardRef<CustomDiceRef, CustomDiceProps>(({ faces }, ref) => {
	const meshRef = useRef<THREE.Group>(null);
	const { camera } = useThree();

	// Expose roll function to parent
	useImperativeHandle(ref, () => ({
		roll: () => {
			if (!meshRef.current) return;
			const p = physics.current;
			const mesh = meshRef.current;

			// Reset state
			p.isDragging = false;
			p.isSettling = false;
			p.targetQuaternion = null;

			// Lift dice up
			mesh.position.set(0, 8, 0);

			// Random velocity
			p.velocity.set(
				(Math.random() - 0.5) * 10,
				5,
				(Math.random() - 0.5) * 10
			);

			// Random spin
			const spinForce = 50;
			p.angularVelocity.set(
				(Math.random() - 0.5) * spinForce,
				(Math.random() - 0.5) * spinForce,
				(Math.random() - 0.5) * spinForce
			);
		}
	}));

	// Constants
	const RADIUS = 2.5;
	const GRAVITY = -90;
	const BOUNCE_FACTOR = 0.4;
	const FRICTION_GROUND = 0.94;
	const DRAG_PLANE_Y = RADIUS * 1.2;
	const WALL_BOUNCE = 0.5; // Bounciness of screen edges

	// State for Physics
	const physics = useRef({
		velocity: new THREE.Vector3(0, 0, 0),
		angularVelocity: new THREE.Vector3(0, 0, 0),
		isDragging: false,
		isSettling: false,
		targetQuaternion: null as THREE.Quaternion | null,
		dragOffset: new THREE.Vector3(),
		dragPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -DRAG_PLANE_Y),
		frustum: new THREE.Frustum(),
		projScreenMatrix: new THREE.Matrix4()
	});

	// Generate Geometry
	const faceData = useMemo(() => generateFaceData(RADIUS, faces), [RADIUS, faces]);

	// Cleanup listeners on unmount just in case
	useEffect(() => {
		return () => {
			window.removeEventListener('pointerup', handleGlobalPointerUp);
		};
	}, []);

	const handleGlobalPointerUp = useCallback((e: PointerEvent) => {
		const p = physics.current;
		if (!p.isDragging) return;

		p.isDragging = false;

		// Clean up listener
		window.removeEventListener('pointerup', handleGlobalPointerUp);

		// --- THROW LOGIC ---
		const throwSpeed = p.velocity.length();

		// Reverting to physics-based rotation with some randomness
		// This feels more natural than pure random rotation
		const randomSpin = 15;

		p.angularVelocity.x = (Math.random() - 0.5) * randomSpin + p.velocity.z * 2.0;
		p.angularVelocity.y = (Math.random() - 0.5) * randomSpin;
		p.angularVelocity.z = (Math.random() - 0.5) * randomSpin - p.velocity.x * 2.0;

		if (throwSpeed < 1) {
			// Even for gentle drops, ensure some spin
			p.angularVelocity.add(new THREE.Vector3(
				(Math.random() - 0.5) * 5,
				(Math.random() - 0.5) * 5,
				(Math.random() - 0.5) * 5
			));
		}
	}, []);

	const handlePointerDown = useCallback((e: any) => {
		e.stopPropagation();
		const p = physics.current;

		if (p.isDragging) return;

		p.isDragging = true;
		p.isSettling = false;
		p.targetQuaternion = null;

		p.velocity.set(0, 0, 0);
		p.angularVelocity.set(0, 0, 0);

		const raycaster = new THREE.Raycaster();
		raycaster.setFromCamera(e.pointer, camera);
		const intersectPoint = new THREE.Vector3();
		const hit = raycaster.ray.intersectPlane(p.dragPlane, intersectPoint);

		if (hit && meshRef.current) {
			p.dragOffset.subVectors(meshRef.current.position, intersectPoint);
		} else {
			p.dragOffset.set(0, 0, 0);
		}

		window.addEventListener('pointerup', handleGlobalPointerUp);
	}, [camera, handleGlobalPointerUp]);


	useFrame((state, delta) => {
		if (!meshRef.current) return;
		const p = physics.current;
		const mesh = meshRef.current;

		// Safe delta
		const dt = Math.min(Math.max(delta, 0.001), 0.04);

		// Update Frustum for Wall Collisions
		camera.updateMatrixWorld();
		p.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
		p.frustum.setFromProjectionMatrix(p.projScreenMatrix);

		// --- DRAGGING STATE ---
		if (p.isDragging) {
			const raycaster = new THREE.Raycaster();
			raycaster.setFromCamera(state.pointer, camera);

			const intersectPoint = new THREE.Vector3();
			const hit = raycaster.ray.intersectPlane(p.dragPlane, intersectPoint);

			if (hit) {
				const targetPos = intersectPoint.clone().add(p.dragOffset);

				// Calculate velocity (Distance / Time)
				const movement = new THREE.Vector3().subVectors(targetPos, mesh.position);
				p.velocity.copy(movement.divideScalar(dt));

				mesh.position.copy(targetPos);
				p.angularVelocity.set(0, 0, 0);
			}
			return;
		}

		// --- SETTLING STATE ---
		if (p.isSettling && p.targetQuaternion) {
			mesh.quaternion.slerp(p.targetQuaternion, 15 * dt);

			if (mesh.quaternion.angleTo(p.targetQuaternion) < 0.001) {
				mesh.quaternion.copy(p.targetQuaternion);
				p.isSettling = false;
				p.targetQuaternion = null;
			}
			return;
		}

		// --- PHYSICS SIMULATION ---

		// 1. Gravity
		p.velocity.y += GRAVITY * dt;

		// 2. Move
		mesh.position.add(p.velocity.clone().multiplyScalar(dt));

		// 3. Rotate
		const rotationChange = new THREE.Quaternion(
			p.angularVelocity.x * dt * 0.5,
			p.angularVelocity.y * dt * 0.5,
			p.angularVelocity.z * dt * 0.5,
			1.0
		);
		rotationChange.normalize();
		mesh.quaternion.multiplyQuaternions(rotationChange, mesh.quaternion);

		// 4. Floor Collision
		if (mesh.position.y < RADIUS) {
			mesh.position.y = RADIUS;

			if (p.velocity.y < -2.0) {
				// Bounce
				p.velocity.y = -p.velocity.y * BOUNCE_FACTOR;

				// Friction
				p.velocity.x *= FRICTION_GROUND;
				p.velocity.z *= FRICTION_GROUND;

				// Impact Spin
				const impactForce = p.velocity.length();
				if (impactForce > 5) {
					p.angularVelocity.x += (Math.random() - 0.5) * impactForce * 0.5;
					p.angularVelocity.z += (Math.random() - 0.5) * impactForce * 0.5;
				}
			} else {
				// Rolling / Slide
				p.velocity.y = 0;
				p.velocity.x *= 0.9;
				p.velocity.z *= 0.9;
				p.angularVelocity.multiplyScalar(0.9);
			}
		}

		// 5. Screen Edge Collision (Frustum Walls)
		// We check the 4 side planes of the frustum (indices 0-3 typically: Right, Left, Bottom, Top)
		for (let i = 0; i < 4; i++) {
			const plane = p.frustum.planes[i];
			const distance = plane.distanceToPoint(mesh.position);

			if (distance < RADIUS) {
				// Collision detected

				// Push back
				const penetration = RADIUS - distance;
				const pushVec = plane.normal.clone().multiplyScalar(penetration);
				mesh.position.add(pushVec);

				// Reflect velocity: V_new = V - 2 * (V . N) * N
				const vDotN = p.velocity.dot(plane.normal);
				if (vDotN < 0) { // Only bounce if moving towards the wall
					const reflection = plane.normal.clone().multiplyScalar(2 * vDotN);
					p.velocity.sub(reflection);
					p.velocity.multiplyScalar(WALL_BOUNCE); // Loss of energy

					// Add spin friction
					p.angularVelocity.multiplyScalar(0.8);
				}
			}
		}

		// 6. Stop & Snap
		const speed = p.velocity.length();
		const rotSpeed = p.angularVelocity.length();

		if (mesh.position.y <= RADIUS + 0.01 && speed < 0.15 && rotSpeed < 0.3 && !p.isSettling) {
			p.velocity.set(0, 0, 0);
			p.angularVelocity.set(0, 0, 0);

			const targetQ = getSnapRotation(mesh.quaternion.clone(), faceData);
			if (targetQ) {
				p.isSettling = true;
				p.targetQuaternion = targetQ;
			}
		}
	});

	return (
		<group ref={meshRef} position={[0, 5, 0]}>
			<group onPointerDown={handlePointerDown}>
				<Icosahedron args={[RADIUS, 0]} castShadow receiveShadow>
					<meshStandardMaterial
						color={COLORS.DIE_BODY}
						roughness={0.3}
						metalness={0.1}
						flatShading={true}
					/>
				</Icosahedron>

				{/* Wireframe overlay */}
				<mesh scale={[1.005, 1.005, 1.005]}>
					<icosahedronGeometry args={[RADIUS, 0]} />
					<meshBasicMaterial color={COLORS.WIREFRAME} wireframe transparent opacity={0.1} />
				</mesh>

				{faceData.map((face) => (
					<FaceText
						key={face.id}
						position={face.center}
						quaternion={face.quaternion}
						text={face.text}
						color={face.color}
					/>
				))}
			</group>
		</group>
	);
});


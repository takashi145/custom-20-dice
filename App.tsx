
import React, { useEffect, useState, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, ContactShadows, OrbitControls } from '@react-three/drei';
import { CustomDice, CustomDiceRef } from './components/CustomDice';

const SceneSetup: React.FC = () => {
	const { camera } = useThree();
	useEffect(() => {
		// Ensure the camera looks at the center where the dice is
		camera.lookAt(0, 0, 0);
	}, [camera]);
	return (
		<>
			{/* OrbitControls for zoom only - rotation and panning disabled to preserve dice interaction */}
			<OrbitControls
				enableRotate={false}
				enablePan={false}
				enableZoom={true}
				minDistance={15}
				maxDistance={50}
				zoomSpeed={1.2}
			/>
		</>
	);
};

const App: React.FC = () => {
	const diceRef = useRef<CustomDiceRef>(null);

	// Initialize state from localStorage or default
	const [faces, setFaces] = useState<{ text: string; color: string }[]>(() => {
		const saved = localStorage.getItem('dice_faces');
		if (saved) {
			try {
				return JSON.parse(saved);
			} catch (e) {
				console.error("Failed to parse saved faces", e);
			}
		}
		return [
			...Array(19).fill({ text: '当たり', color: '#ffffff' }),
			{ text: 'はずれ', color: '#ff3333' }
		];
	});

	const [isDrawerOpen, setIsDrawerOpen] = useState(false);

	// Debounced save to localStorage
	useEffect(() => {
		const timer = setTimeout(() => {
			localStorage.setItem('dice_faces', JSON.stringify(faces));
		}, 1000); // Save after 1 second of no changes

		return () => clearTimeout(timer);
	}, [faces]);

	const handleTextChange = (index: number, value: string) => {
		const newFaces = [...faces];
		newFaces[index] = { ...newFaces[index], text: value };
		setFaces(newFaces);
	};

	const handleColorChange = (index: number, value: string) => {
		const newFaces = [...faces];
		newFaces[index] = { ...newFaces[index], color: value };
		setFaces(newFaces);
	};

	const handleReset = () => {
		if (window.confirm('Are you sure you want to reset all settings?')) {
			const defaultFaces = [
				...Array(19).fill({ text: '当たり', color: '#ffffff' }),
				{ text: 'はずれ', color: '#ff3333' }
			];
			setFaces(defaultFaces);
			localStorage.removeItem('dice_faces');
		}
	};

	return (
		<div className="relative w-full h-screen bg-slate-900 overflow-hidden touch-none select-none">

			{/* 3D Scene */}
			<div className="absolute inset-0 z-0">
				{/* Camera setup for a good perspective */}
				<Canvas shadows camera={{ position: [0, 22, 18], fov: 35 }}>
					<SceneSetup />
					<ambientLight intensity={0.7} />
					<spotLight position={[5, 25, 5]} angle={0.3} penumbra={1} intensity={2} castShadow />
					<pointLight position={[-10, 10, -10]} intensity={1} color="#a5b4fc" />

					<CustomDice ref={diceRef} faces={faces} />

					{/* Floor Shadow */}
					<ContactShadows position={[0, 0.01, 0]} opacity={0.6} scale={60} blur={2.5} far={4} color="#000000" />

					<Environment preset="city" />
				</Canvas>
			</div>

			{/* Roll Button */}
			<button
				className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 px-8 py-3 bg-indigo-600 text-white font-bold rounded-full hover:bg-indigo-500 transition-colors shadow-lg"
				onClick={() => diceRef.current?.roll()}
			>
				Roll
			</button>

			{/* Settings Button */}
			<button
				className="absolute top-4 right-4 z-10 p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors"
				onClick={() => setIsDrawerOpen(true)}
			>
				<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-white">
					<path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
					<path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
				</svg>
			</button>

			{/* Drawer */}
			<div className={`absolute inset-y-0 right-0 w-80 bg-slate-800 shadow-2xl transform transition-transform duration-300 ease-in-out z-20 ${isDrawerOpen ? 'translate-x-0' : 'translate-x-full'}`} style={{ transitionProperty: isDrawerOpen ? 'transform' : 'none' }}>
				<div className="p-6 h-full overflow-y-auto">
					<div className="flex justify-between items-center mb-6">
						<h2 className="text-xl font-bold text-white">Dice Faces</h2>
						<button onClick={() => setIsDrawerOpen(false)} className="text-slate-400 hover:text-white">
							<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
								<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
							</svg>
						</button>
					</div>

					<div className="mb-6">
						<button
							onClick={handleReset}
							className="w-full py-2 px-4 bg-red-500/20 text-red-400 border border-red-500/50 rounded hover:bg-red-500/30 transition-colors text-sm font-medium"
						>
							Reset All Settings
						</button>
					</div>

					<div className="space-y-4">
						{faces.map((face, index) => (
							<div key={index} className="bg-slate-700/50 p-3 rounded border border-slate-600">
								<div className="flex justify-between items-center mb-2">
									<label className="text-xs font-medium text-slate-400">Face {index + 1}</label>
									<input
										type="color"
										value={face.color}
										onChange={(e) => handleColorChange(index, e.target.value)}
										className="w-6 h-6 rounded cursor-pointer border-none bg-transparent"
										title="Text Color"
									/>
								</div>
								<input
									type="text"
									value={face.text}
									onChange={(e) => handleTextChange(index, e.target.value)}
									className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-indigo-500 text-sm"
									placeholder={`Face ${index + 1} `}
								/>
							</div>
						))}
					</div>
				</div>
			</div>

			{/* Overlay to close drawer */}
			{isDrawerOpen && (
				<div
					className="absolute inset-0 bg-black/50 z-10"
					onClick={() => setIsDrawerOpen(false)}
				/>
			)}
		</div>
	);
};

export default App;

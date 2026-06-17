import React from 'react';
import { Text, View, Pressable } from 'react-native';
import useTasksStore from '@/store/useTasksStore';

export default function TailwindTest() {
  const { tasks, createTask, toggleComplete, clearAll } = useTasksStore();

  const addSample = () => {
    createTask({ title: `Tarea ejemplo ${new Date().toLocaleTimeString()}`, startTime: '09:00', endTime: '09:30' });
  };

  return (
    <View className="flex-1 bg-slate-900 justify-center items-center px-4">
      <Text className="text-white text-xl mb-4">Tailwind / NativeWind Test</Text>

      <View className="w-full bg-slate-800 rounded-lg p-4">
        <Text className="text-slate-200 mb-2">Tareas almacenadas: {tasks.length}</Text>
        {tasks.slice(0, 5).map((t) => (
          <Pressable
            key={t.id}
            onPress={() => toggleComplete(t.id)}
            className={`py-2 px-3 rounded mb-2 ${t.completed ? 'bg-green-600' : 'bg-slate-700'}`}>
            <Text className="text-white">{t.title}</Text>
            <Text className="text-slate-200 text-sm">{t.startTime} - {t.endTime}</Text>
          </Pressable>
        ))}

        <Pressable onPress={addSample} className="mt-2 py-2 bg-indigo-600 rounded">
          <Text className="text-center text-white">Añadir tarea ejemplo</Text>
        </Pressable>

        <Pressable onPress={() => clearAll()} className="mt-2 py-2 bg-red-600 rounded">
          <Text className="text-center text-white">Limpiar</Text>
        </Pressable>
      </View>
    </View>
  );
}

using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class CampusBuilder
{
    [MenuItem("Campus/Create editable campus")]
    public static void Build(){
        if(!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
        var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
        string path=AssetDatabase.GenerateUniqueAssetPath("Assets/Scenes/Ookayama.unity");
        string store=AssetDatabase.GenerateUniqueAssetPath("Assets/Scenes/CampusMeshes.asset");
        bool first=true;
        var root=new GameObject("Ookayama");
        CampusLoader.Assemble(root.transform, asset=>{
            if(first){AssetDatabase.CreateAsset(asset,store);first=false;}
            else AssetDatabase.AddObjectToAsset(asset,store);
        });
        AssetDatabase.SaveAssets();
        if(!EditorSceneManager.SaveScene(scene,path))throw new System.IO.IOException(path);
        Selection.activeGameObject=root;
        if(SceneView.lastActiveSceneView!=null)
            SceneView.lastActiveSceneView.LookAt(new Vector3(50,0,0),Quaternion.Euler(36,207,0),230);
        Debug.Log("Saved "+path);
    }
}

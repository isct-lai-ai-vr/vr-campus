using UnityEditor;
using UnityEngine;

// Import settings for the pictures that Tools/campus.mjs writes: t* = colour, n* = normal map.
public class CampusImport : AssetPostprocessor
{
    void OnPreprocessTexture(){
        if(!assetPath.Contains("/Resources/Ookayama/"))return;
        string file=System.IO.Path.GetFileName(assetPath);
        if(file.Length<2||!char.IsDigit(file[1]))return;
        var importer=(TextureImporter)assetImporter;
        importer.maxTextureSize=1024;
        importer.wrapMode=TextureWrapMode.Repeat;
        if(file[0]=='n')importer.textureType=TextureImporterType.NormalMap;
        else if(file[0]=='t'){
            importer.anisoLevel=8;
            if(file.EndsWith(".png")){
                // cut out leaves and gratings keep their density in the distance
                importer.alphaIsTransparency=true;
                importer.mipMapsPreserveCoverage=true;
                importer.alphaTestReferenceValue=.45f;
            }
        }
    }
}

import { useMemo } from "react";
import * as ImagePicker from "expo-image-picker";

import type { UseUploadthingProps } from "@uploadthing/react";
import { __useUploadThingInternal } from "@uploadthing/react/native";
import { generatePermittedFileTypes } from "@uploadthing/shared";
import type {
  ExpandedRouteConfig,
  ExtendObjectIf,
  FetchEsque,
} from "@uploadthing/shared";
import type { FileRouter } from "uploadthing/server";
import type { inferEndpointInput } from "uploadthing/types";

const generateMediaTypes = (config: ExpandedRouteConfig | undefined) => {
  const { fileTypes, multiple } = generatePermittedFileTypes(config);
  const allowsImg = fileTypes.some((t) => t.startsWith("image"));
  const allowsVid = fileTypes.some((t) => t.startsWith("video"));

  let mediaTypes: ImagePicker.MediaTypeOptions | undefined = undefined;
  if (allowsImg && allowsVid) mediaTypes = ImagePicker.MediaTypeOptions.All;
  else if (allowsImg) mediaTypes = ImagePicker.MediaTypeOptions.Images;
  else if (allowsVid) mediaTypes = ImagePicker.MediaTypeOptions.Videos;

  return { mediaTypes, multiple };
};

export const GENERATE_useImageUploader = <
  TRouter extends FileRouter,
>(initOpts: {
  url: URL;
  fetch: FetchEsque;
}) => {
  const useImageUploader = <TEndpoint extends keyof TRouter>(
    endpoint: TEndpoint,
    opts?: UseUploadthingProps<TRouter[TEndpoint]>,
  ) => {
    const { routeConfig, startUpload, isUploading } = __useUploadThingInternal(
      initOpts.url,
      endpoint,
      initOpts.fetch,
      opts,
    );
    const { mediaTypes, multiple } = useMemo(
      () => generateMediaTypes(routeConfig),
      [routeConfig],
    );

    const openImagePicker = async (
      opts: {
        /**
         * Whether to show a UI to edit the image after it is picked
         * If multiple files are allowed to be uploaded, this will be ignored and set to false
         */
        allowsEditing?: boolean;
        /**
         * The quality of the image to pick
         * @default 1
         */
        quality?: number;
        /**
         * Open Library or Camera
         * @default "library"
         */
        source?: "library" | "camera";
        /**
         * Called when there are insufficient permissions to use the image picker
         */
        onInsufficientPermissions?: () => void;
        /**
         * Called when the user cancels the picker
         */
        onCancel?: () => void;
      } & ExtendObjectIf<
        inferEndpointInput<TRouter[TEndpoint]>,
        { input: inferEndpointInput<TRouter[TEndpoint]> }
      >,
    ) => {
      const { source = "library", allowsEditing = false, quality = 1 } = opts;
      let launchFn: typeof ImagePicker.launchImageLibraryAsync;
      let getPermissionFn: () => Promise<ImagePicker.PermissionResponse>;
      let requestPermissionFn: () => Promise<ImagePicker.PermissionResponse>;

      if (source === "camera") {
        launchFn = ImagePicker.launchCameraAsync;
        getPermissionFn = ImagePicker.getCameraPermissionsAsync;
        requestPermissionFn = ImagePicker.requestCameraPermissionsAsync;
      } else {
        launchFn = ImagePicker.launchImageLibraryAsync;
        getPermissionFn = ImagePicker.getMediaLibraryPermissionsAsync;
        requestPermissionFn = ImagePicker.requestMediaLibraryPermissionsAsync;
      }

      const currentPermissions = await getPermissionFn();
      let granted = currentPermissions.granted;
      if (!granted && currentPermissions.canAskAgain) {
        const newPermissions = await requestPermissionFn();
        granted = newPermissions.granted;
      }
      if (!granted) return opts.onInsufficientPermissions?.();

      const response = await launchFn({
        mediaTypes: mediaTypes ?? ImagePicker.MediaTypeOptions.All,
        allowsEditing: multiple ? false : allowsEditing,
        allowsMultipleSelection: multiple,
        quality,
      });
      if (response.canceled) return opts.onCancel?.();

      const files = response.assets.map((a) => {
        const name =
          a.fileName ?? a.uri.split("/").pop() ?? "unknown-filename";
        const type =
          a.mimeType ?? a.type ?? "application/octet-stream";
        const size = a.fileSize;

        if (typeof size !== "number" || size <= 0) {
          throw new Error(`Invalid image file size: ${name}`);
        }

        /**
         * React Native FormData supports URI-backed file objects.
         * Avoid fetch(uri).blob() because it may produce an incorrect
         * Blob size for local image URIs in React Native.
         */
        return {
          uri: a.uri,
          name,
          type,
          size,
          lastModified: Date.now(),
        };
      });

      // This cast works cause you can append { uri, type, name } as FormData
      return startUpload(
        files as unknown as File[],
        "input" in opts ? opts.input : undefined,
      );
    };

    return { openImagePicker, isUploading };
  };

  return useImageUploader;
};

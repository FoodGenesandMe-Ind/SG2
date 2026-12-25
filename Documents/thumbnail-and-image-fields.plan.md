---

name: Thumbnail and image fields
overview: Plan the Thumbnail view question at table create, the system thumb field with a locked aspect ratio, framed upload and filmstrips, and custom image fields. Do not build this yet. The Shot.image to Shot.thumb rename is a separate change already requested.
todos:

- id: rename-done
content: Shot.image is renamed to Shot.thumb, label Thumbnail. This plan does not redo that rename.
status: completed
- id: ask-nephi-open  
content: Confirm the open points before building, including system thumb, aspect ratio, size limits, formats, and the custom field type name. *[Nephi: 1) users, upon creating a table have the option in the new table form to 'Enable thumbnail view' (adds a system thumbnail field); if enabled, they pick the aspect ratio, which has a default of 16:9, but we have a 'custom' option that has the user enter 'width' and then 'height'.   2) users have the option to add this field later. Example: I did not put that field on my Assets table, so when I go to Configure>Database>Asset, and hit "+ Custom field" I will see 'system media (enables thumb view)' as a field type; but on Task I don't see that option because I already have it:  a Table can only have one of them, after that a Table can only have additional custom fields of type media.  TBD: file types size limits, my line in the sand is that we accept all standard image formats and transcode them down to the right aspect ratio and a standard format using the minimum number of pixels needed so that we have fast page loads, and use as little storage as possible.]*  
status: pending
- id: table-create-thumb
content: When a table is created, ask whether it wants a Thumbnail view. If yes, add that table's own thumb system field and enable Thumbnail view.
status: pending
- id: lock-aspect
content: Lock the system thumb field to the table's aspect ratio, and keep Shot on one uniform ratio.
status: pending
- id: thumb-upload-frame
content: Add the thumb upload form, with positioning inside the frame, popular image formats, and a transcoder that right-sizes photos and screenshots.
status: pending
- id: thumb-filmstrip
content: Let the system thumb field hold a filmstrip as well as a still.
status: pending
- id: custom-image-fields
content: Let users create custom image fields with their own aspect-ratio and file-size limits, shown beside the system thumb and separate from Versions and note attachments.
status: pending
- id: permissions-metering
content: Enforce field Read and Edit on every thumb and image byte, and meter stored copies. Do not invent charge thresholds.
status: pending
isProject: false

---

# Thumbnail and image fields

Do not build this yet. This plan covers Nephi's notes after the Shot Thumbnail field rename. The rename itself is not part of the build: Shot `image` becomes Shot `thumb`, and the label stays Thumbnail.

## What the notes ask for

- Some tables want a uniform aspect ratio. Shot is the example.
- When a table is created, ask whether the user wants a Thumbnail view.
- If yes, that table gets its own `thumb` system field.
- The system thumb field locks its aspect ratio.
- The upload form lets the user position the image in a frame.
- The system thumb field can also hold filmstrips.
- Users can create custom image fields, with limits on aspect ratio and file size.
- Upload accepts any popular image format.
- A transcoder right-sizes photos and screenshots.
- This does not replace Versions or note attachments. It is a lightweight way to show images besides the system thumb field.

## What exists today

- The only media field is Shot Thumbnail. After the rename its `api_name` is `thumb`, its label is Thumbnail, and its type is `media`. It stores no file. The UI paints a 16:9 placeholder.
- Views take the first non-hidden media field as the table thumbnail. A second media field would be ignored or would displace Thumbnail.
- Create field does not offer Media. There is no table-create form in the prototype yet.
- Thumbnail view, cards, kanban, the table thumbnail column, the size slider, and fields inside or below the thumbnail already exist.
- Versions are the review records. Notes carry attachments. Neither is a media field.
- Local media storage is a must-have. Cloud storage is planned in many sizes and formats. Charge thresholds are not set.

## Decisions to confirm before building

Ask Nephi before any of these become product rules. Do not invent the missing numbers or lists.

1. **System field.** The notes call `Table.thumb` a system field. AGENTS.md says ask before making anything `system: true`. The notes already say system. Confirm that yes, and confirm that a table which declines Thumbnail view does not get the field.
2. **Existing tables.** Shot already has `thumb`. Assets, Versions, and custom tables do not. Confirm whether only newly created tables are asked, or existing tables are asked once as well.
3. **Aspect ratio.** The prototype already displays thumbnails at 16:9. Confirm the locked ratio for Shot, and whether each table that wants Thumbnail view picks its own ratio at create.
4. **Custom image field type.** The catalog type today is `media`. The notes say custom image fields. Confirm the type id and the UI label before Create field offers it. Do not add a second type beside `media` unless Nephi names it.
5. **Limits.** The notes say limits on aspect ratio and file size. Do not invent the ratios or the byte caps. Confirm who sets them: the person creating the field, or a company default.
6. **Formats.** The notes say any popular image format. Confirm the accepted list before the uploader rejects a file.
7. **Right-size targets.** The notes say a transcoder right-sizes photos and screenshots. Confirm the output sizes. Do not invent pixel dimensions.
8. **Filmstrip.** Confirm whether a filmstrip is one value of `thumb`, or a still plus a filmstrip stored together.

## Build order

Build in this order. Each step should leave the current Shot thumbnail views working.

1. **Table create asks about Thumbnail view.** Reuse the existing create-form pattern: labeled fields, checkbox or yes/no with a tooltip that states the current choice, and the green flash on save. If the answer is yes, create `thumb` on that table, labeled Thumbnail, and turn Thumbnail view on. If the answer is no, do not add the field, and do not offer Thumbnail view for that table.
2. **Lock the system thumb aspect ratio.** The thumb display already uses a fixed frame. Store the ratio on the field or the table, and render every thumb of that table in that frame. Shot stays uniform. A later upload that does not match the ratio is positioned in the frame, not stretched into a second ratio.
3. **Thumb upload and framing.** Add upload on the thumb field. The form shows the locked frame and lets the user position the image inside it. Accept the confirmed popular formats. Run the transcoder before the stored thumb is shown. Keep the field off the Create record required list until Nephi says a thumb is required. A successful save uses the existing green flash.
4. **Filmstrips on the system thumb.** After a still can be uploaded and framed, let `thumb` hold a filmstrip. Reuse the same frame and the same field permissions. Do not add a second system field for the filmstrip unless Nephi asks.
5. **Custom image fields.** Offer the confirmed image type on Create field. Each field gets its own aspect-ratio limit and file-size limit. Show the field as its own value in table, card, thumbnail, kanban, and detail, the same way other fields show. Do not make a custom image field the table thumbnail. The table thumbnail stays `thumb` when the table has one. Change `tableKind` so a second image field no longer displaces `thumb`.
6. **Permissions and metering.** Every read of a thumb, filmstrip, or custom image checks Read on that field. Upload and replace check Edit. Meter the stored originals and the right-sized copies. Local originals and cloud copies stay on the same storage path planned for media. Do not set charge thresholds.

## Widgets and patterns to reuse

- Thumbnail view, the thumbnail size slider, and fields inside or below the thumbnail.
- Card and kanban thumbnail placement: header or body, and the switch that turns the image off.
- Table thumbnail column, including the 16:9 cell already used for media.
- Record detail header image.
- Create field form, including Type, Permissions, and Create field.
- Field permissions matrix: Hidden, Read, Create, Edit, Delete.
- Required checkbox pattern, only if a thumb or image field is later allowed to be required.
- Configure > Database rename: Edit link, Keep, Escape, green flash. The thumb label stays Thumbnail unless someone renames it.
- Page > Configure > Display for whether a view shows the field.
- Existing tooltips on icon controls, including a disabled control that says why.

## What stays out of scope

- Versions, playlists, cuts, the review player, markup, approval, and Play the latest.
- Note attachments and issue-comment attachments.
- Pipeline publishes, storage roots, and local NAS originals, except that thumb and image bytes must use the same storage path once that path exists.
- Replacing the system thumb with a custom image field.
- Inventing aspect ratios, file-size caps, format lists, transcoder pixel sizes, or charge thresholds.
- Building any of this before Nephi confirms the open points.
- Marking anything Approved in the design registry. New upload, frame, and filmstrip UI starts as Proposed.

## Done when

- A new table can decline Thumbnail view and then has no `thumb` field.
- A new table that accepts Thumbnail view has its own `thumb` field, locked to one aspect ratio.
- A person can upload a popular image format, position it in the frame, and see the right-sized thumb.
- The system thumb can hold a filmstrip.
- A user can create a custom image field with its own aspect-ratio and file-size limits, and that field does not replace `thumb`.
- Versions and note attachments still work as they do now.
